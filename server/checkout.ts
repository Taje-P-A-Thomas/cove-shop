// Pricing and placing orders on the server: the totals come from the prices and stock held in
// Postgres, stock is taken in the same transaction as the order, and a PayPal order is only
// marked paid once the server has checked the payment with PayPal itself.
import { randomBytes } from 'node:crypto';
import type { ApiOrder, ApiQuote, ApiUser, PaymentStatus, PayMethod } from '../src/lib/apiTypes';
import { byId, type DeliveryId } from '../src/lib/data';
import { isOrderId, usdFromJmd } from '../src/lib/paypal';
import { verifyPaypalOrder, type PaypalCheck } from '../src/lib/paypalVerify';
import { isDeliveryId, normalisePromo, priceLines } from '../src/lib/pricing';
import { cleanAddress, type AddressInput } from '../src/lib/validation';
import { db, isUniqueViolation, transaction, type Db } from './db';
import { HttpError } from './http';
import { ORDER_COLUMNS, withDetails, type OrderRow } from './orderRows';
import { expireUnpaid } from './progress';

export type LineInput = { productId: string; color?: string; size?: string; qty: number };
export type CartInput = { lines: LineInput[]; promo?: string; deliveryId: DeliveryId };
export type OrderInput = CartInput & { method: PayMethod; address: AddressInput | null; expectedTotal?: number };

const METHODS: readonly PayMethod[] = ['visa', 'mc', 'cod', 'paypal'];
const MAX_LINES = 20;

const optionText = (raw: unknown) => (typeof raw === 'string' && raw.trim() ? raw.trim().slice(0, 40) : undefined);

/** Reads a bag from a request body: known products, sizes and colours they come in, 1 to 99 of each. */
export function parseCart(body: Record<string, unknown>): CartInput {
  if (!Array.isArray(body.lines) || !body.lines.length) throw new HttpError(400, 'Your bag is empty.', 'invalid');
  if (body.lines.length > MAX_LINES) throw new HttpError(400, `A bag can hold up to ${MAX_LINES} lines.`, 'invalid');
  const lines = body.lines.map((raw): LineInput => {
    const l = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const product = typeof l.productId === 'string' ? byId(l.productId) : undefined;
    if (!product) throw new HttpError(400, 'Something in your bag is no longer sold.', 'invalid');
    const qty = Number(l.qty);
    if (!Number.isInteger(qty) || qty < 1 || qty > 99)
      throw new HttpError(400, 'Quantities go from 1 to 99.', 'invalid');
    const color = optionText(l.color);
    const size = optionText(l.size);
    if (color && !product.colors?.some((c) => c.name === color)) {
      throw new HttpError(400, `${product.name} doesn't come in ${color}.`, 'invalid');
    }
    if (product.sizes && (!size || !product.sizes.includes(size))) {
      throw new HttpError(400, `Pick a size for ${product.name}.`, 'invalid');
    }
    return { productId: product.id, color, size: product.sizes ? size : undefined, qty };
  });
  const deliveryId = body.deliveryId === undefined ? 'standard' : body.deliveryId;
  if (!isDeliveryId(deliveryId)) throw new HttpError(400, 'Pick a delivery option.', 'invalid');
  if (body.promo !== undefined && body.promo !== null && body.promo !== '' && !normalisePromo(body.promo)) {
    throw new HttpError(400, "That code isn't valid. Try COVE10 or FREESHIP.", 'invalid');
  }
  return { lines, promo: normalisePromo(body.promo), deliveryId };
}

/** Reads a whole order: the bag, a payment method and (unless picking up in store) an address. */
export function parseOrder(body: Record<string, unknown>): OrderInput {
  const cart = parseCart(body);
  const method = body.method as PayMethod;
  if (!METHODS.includes(method)) throw new HttpError(400, 'Pick a way to pay.', 'invalid');
  let address: AddressInput | null = null;
  if (cart.deliveryId !== 'pickup') {
    const cleaned = cleanAddress(body.address);
    if ('problem' in cleaned) throw new HttpError(400, cleaned.problem, 'invalid');
    address = cleaned.address;
  }
  const expected = body.expectedTotal;
  return { ...cart, method, address, ...(Number.isInteger(expected) ? { expectedTotal: expected as number } : {}) };
}

type ProductRow = { id: string; name: string; price: number; was_price: number | null; stock: number };

async function loadProducts(dbc: Db, ids: string[], lock: boolean) {
  const { rows } = await dbc.query<ProductRow>(
    `SELECT id, name, price, was_price, stock FROM products WHERE id = ANY($1::text[]) ORDER BY id${lock ? ' FOR UPDATE' : ''}`,
    [[...new Set(ids)]],
  );
  return new Map(rows.map((r) => [r.id, r]));
}

/** Adds up a bag at the shop's own prices and says which lines can't be filled as asked. */
function priceCartRows(cart: CartInput, rows: Map<string, ProductRow>) {
  const wanted = new Map<string, number>();
  for (const l of cart.lines) wanted.set(l.productId, (wanted.get(l.productId) ?? 0) + l.qty);
  const problems: ApiQuote['problems'] = [];
  for (const [id, qty] of wanted) {
    const p = rows.get(id);
    if (!p) problems.push({ productId: id, message: 'No longer sold.' });
    else if (p.stock === 0) problems.push({ productId: id, message: `${p.name} is sold out.` });
    else if (p.stock < qty) problems.push({ productId: id, message: `Only ${p.stock} left of ${p.name}.` });
  }
  const totals = priceLines(
    cart.lines.map((l) => {
      const p = rows.get(l.productId);
      return { price: p?.price ?? 0, was: p?.was_price, qty: l.qty };
    }),
    cart.promo,
    cart.deliveryId,
  );
  return { totals, problems, wanted };
}

export async function quote(cart: CartInput): Promise<ApiQuote> {
  const rows = await loadProducts(
    await db(),
    cart.lines.map((l) => l.productId),
    false,
  );
  const { totals, problems } = priceCartRows(cart, rows);
  return { ...totals, promo: cart.promo ?? null, usd: usdFromJmd(totals.total), problems };
}

const newPaymentRef = () =>
  `COVE-${Date.now().toString(36).toUpperCase()}-${randomBytes(4).toString('hex').toUpperCase()}`;

function paymentFor(method: PayMethod): PaymentStatus {
  return method === 'paypal' ? 'awaiting' : method === 'cod' ? 'on_delivery' : 'demo';
}

/** Places an order: stock is taken and the order written in one transaction, or nothing happens. */
export async function placeOrder(user: ApiUser, input: OrderInput): Promise<ApiOrder> {
  await expireUnpaid();
  const id = await transaction(async (client) => {
    const rows = await loadProducts(
      client,
      input.lines.map((l) => l.productId),
      true,
    );
    const { totals, problems, wanted } = priceCartRows(input, rows);
    if (problems.length) throw new HttpError(409, problems.map((p) => p.message).join(' '), 'stock');
    if (input.expectedTotal !== undefined && input.expectedTotal !== totals.total) {
      throw new HttpError(
        409,
        'Prices changed since you opened checkout. Check the new total and try again.',
        'price_changed',
      );
    }
    for (const [productId, qty] of wanted) {
      await client.query('UPDATE products SET stock = stock - $2, updated_at = now() WHERE id = $1', [productId, qty]);
    }
    const paypal = input.method === 'paypal';
    const { rows: made } = await client.query<{ id: string }>(
      `INSERT INTO orders (user_id, status, delivery_id, method, payment_status, payment_ref, usd_cents,
         subtotal, discount, delivery_fee, total, promo, address, placed_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, CASE WHEN $14 THEN NULL ELSE now() END)
       RETURNING id`,
      [
        user.id,
        paypal ? 'awaiting_payment' : 'placed',
        input.deliveryId,
        input.method,
        paymentFor(input.method),
        paypal ? newPaymentRef() : null,
        paypal ? Math.round(usdFromJmd(totals.total) * 100) : null,
        totals.subtotal,
        totals.discount,
        totals.delivery,
        totals.total,
        input.promo ?? null,
        input.address ? JSON.stringify(input.address) : null,
        paypal,
      ],
    );
    const orderId = made[0].id;
    await client.query(
      `INSERT INTO order_lines (order_id, line_no, product_id, name, color, size, qty, unit_price)
       SELECT $1, s.n, s.product_id, s.name, s.color, s.size, s.qty, s.price
       FROM unnest($2::int[], $3::text[], $4::text[], $5::text[], $6::text[], $7::int[], $8::int[])
         AS s(n, product_id, name, color, size, qty, price)`,
      [
        orderId,
        input.lines.map((_, i) => i + 1),
        input.lines.map((l) => l.productId),
        input.lines.map((l) => rows.get(l.productId)!.name),
        input.lines.map((l) => l.color ?? null),
        input.lines.map((l) => l.size ?? null),
        input.lines.map((l) => l.qty),
        input.lines.map((l) => rows.get(l.productId)!.price),
      ],
    );
    await client.query('INSERT INTO order_events (order_id, status) VALUES ($1, $2)', [
      orderId,
      paypal ? 'awaiting_payment' : 'placed',
    ]);
    return orderId;
  });
  return getOrder(user, id);
}

/** One of this user's orders (404 for anyone else's, so ids can't be probed). */
export async function getOrder(user: ApiUser, id: string, dbc?: Db): Promise<ApiOrder> {
  if (!/^\d{1,15}$/.test(id)) throw new HttpError(404, "That order isn't in your account.", 'not_found');
  const conn = dbc ?? (await db());
  const { rows } = await conn.query<OrderRow>(
    `SELECT ${ORDER_COLUMNS} FROM orders o WHERE o.id = $1 AND o.user_id = $2`,
    [id, user.id],
  );
  if (!rows[0]) throw new HttpError(404, "That order isn't in your account.", 'not_found');
  return (await withDetails(conn, rows))[0];
}

type Verify = (orderId: string, usd: number, ref: string) => Promise<PaypalCheck>;

/**
 * Pays a PayPal order: the server asks PayPal (sandbox) whether `paypalOrderId` completed for this
 * order's exact US-dollar amount and reference. Verified: paid. PayPal unreachable or no secret:
 * goes through marked "unchecked" (test, not server-checked). Rejected: stays unpaid, 402.
 */
export async function payOrder(user: ApiUser, id: string, paypalOrderId: unknown, verify: Verify = verifyPaypalOrder) {
  if (!isOrderId(paypalOrderId)) throw new HttpError(400, 'That PayPal order id doesn’t look right.', 'invalid');
  const order = await getOrder(user, id);
  if (order.method !== 'paypal') throw new HttpError(409, "This order isn't paid with PayPal.", 'not_paypal');
  if (order.paypalOrderId === paypalOrderId && order.status !== 'awaiting_payment') return order; // already done
  if (order.status !== 'awaiting_payment') {
    throw new HttpError(
      409,
      order.status === 'cancelled' ? 'This order was cancelled.' : 'This order is already paid.',
      'not_awaiting',
    );
  }
  const check = await verify(paypalOrderId, order.usd ?? 0, order.paymentRef ?? '');
  if (!check.ok)
    throw new HttpError(
      402,
      `PayPal didn't confirm this payment (${check.reason}). The order is still waiting for its payment.`,
      'payment_rejected',
    );
  try {
    await transaction(async (client) => {
      const res = await client.query(
        `UPDATE orders SET status = 'placed', payment_status = $3, paypal_order_id = $4, placed_at = now(), updated_at = now()
         WHERE id = $1 AND user_id = $2 AND status = 'awaiting_payment'`,
        [id, user.id, check.status === 'verified' ? 'paid' : 'unchecked', paypalOrderId],
      );
      if (!res.rowCount)
        throw new HttpError(409, 'This order changed while PayPal was open. Check your orders.', 'not_awaiting');
      const note =
        check.status === 'verified'
          ? 'PayPal sandbox payment checked by the shop'
          : 'PayPal sandbox test, not server-checked';
      await client.query(`INSERT INTO order_events (order_id, status, note) VALUES ($1, 'placed', $2)`, [id, note]);
    });
  } catch (e) {
    if (isUniqueViolation(e))
      throw new HttpError(409, 'That PayPal payment was already used for another order.', 'paypal_used');
    throw e;
  }
  return getOrder(user, id);
}
