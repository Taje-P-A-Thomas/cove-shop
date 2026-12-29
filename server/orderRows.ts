// Reads orders with their lines and status history, and turns database rows into the ApiOrder
// shape the app reads.
import type { ApiOrder, ApiOrderEvent, ApiOrderLine, PaymentStatus, PayMethod } from '../src/lib/apiTypes';
import type { DeliveryId } from '../src/lib/data';
import type { OrderStatus } from '../src/lib/stages';
import type { AddressInput } from '../src/lib/validation';
import type { Db } from './db';

export type OrderRow = {
  id: string;
  user_id: string;
  status: OrderStatus;
  delivery_id: DeliveryId;
  method: PayMethod;
  payment_status: PaymentStatus;
  payment_ref: string | null;
  paypal_order_id: string | null;
  usd_cents: number | null;
  subtotal: number;
  discount: number;
  delivery_fee: number;
  total: number;
  promo: string | null;
  address: AddressInput | null;
  auto_advance: boolean;
  created_at: Date;
  placed_at: Date | null;
  customer_name?: string;
  customer_email?: string;
};

export const ORDER_COLUMNS = `o.id, o.user_id, o.status, o.delivery_id, o.method, o.payment_status, o.payment_ref,
  o.paypal_order_id, o.usd_cents, o.subtotal, o.discount, o.delivery_fee, o.total, o.promo, o.address,
  o.auto_advance, o.created_at, o.placed_at`;

/** Order numbers read like the shop's receipts: CV-10501, CV-10502, … */
export const orderNumber = (id: string | number) => `CV-${10500 + Number(id)}`;

/** Fills in lines and events for a set of order rows (two queries, whatever the count). */
export async function withDetails(dbc: Db, rows: OrderRow[], { customer = false } = {}): Promise<ApiOrder[]> {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const [lines, events] = await Promise.all([
    dbc.query<{
      order_id: string;
      product_id: string;
      name: string;
      color: string | null;
      size: string | null;
      qty: number;
      unit_price: number;
    }>(
      `SELECT order_id, product_id, name, color, size, qty, unit_price FROM order_lines
       WHERE order_id = ANY($1::bigint[]) ORDER BY order_id, line_no`,
      [ids],
    ),
    dbc.query<{ order_id: string; status: OrderStatus; note: string | null; at: Date }>(
      `SELECT order_id, status, note, at FROM order_events WHERE order_id = ANY($1::bigint[]) ORDER BY order_id, at, id`,
      [ids],
    ),
  ]);
  const linesBy = new Map<string, ApiOrderLine[]>();
  for (const l of lines.rows) {
    const list = linesBy.get(String(l.order_id)) ?? [];
    list.push({
      productId: l.product_id,
      name: l.name,
      ...(l.color ? { color: l.color } : {}),
      ...(l.size ? { size: l.size } : {}),
      qty: l.qty,
      price: l.unit_price,
    });
    linesBy.set(String(l.order_id), list);
  }
  const eventsBy = new Map<string, ApiOrderEvent[]>();
  for (const e of events.rows) {
    const list = eventsBy.get(String(e.order_id)) ?? [];
    list.push({ status: e.status, at: e.at.toISOString(), ...(e.note ? { note: e.note } : {}) });
    eventsBy.set(String(e.order_id), list);
  }
  return rows.map((r) => toApiOrder(r, linesBy.get(String(r.id)) ?? [], eventsBy.get(String(r.id)) ?? [], customer));
}

function toApiOrder(r: OrderRow, lines: ApiOrderLine[], events: ApiOrderEvent[], customer: boolean): ApiOrder {
  return {
    id: String(r.id),
    number: orderNumber(r.id),
    status: r.status,
    deliveryId: r.delivery_id,
    method: r.method,
    payment: r.payment_status,
    ...(r.payment_ref ? { paymentRef: r.payment_ref } : {}),
    ...(r.usd_cents ? { usd: r.usd_cents / 100 } : {}),
    ...(r.paypal_order_id ? { paypalOrderId: r.paypal_order_id } : {}),
    lines,
    subtotal: r.subtotal,
    discount: r.discount,
    delivery: r.delivery_fee,
    total: r.total,
    ...(r.promo ? { promo: r.promo } : {}),
    address: r.address,
    createdAt: r.created_at.toISOString(),
    placedAt: r.placed_at ? r.placed_at.toISOString() : null,
    events,
    autoAdvance: r.auto_advance,
    ...(customer && r.customer_email ? { customer: { name: r.customer_name ?? '', email: r.customer_email } } : {}),
  };
}

/** Puts each order line's quantity back on the shelf (used when an order is cancelled or expires). */
export async function restock(dbc: Db, orderIds: string[]) {
  if (!orderIds.length) return;
  await dbc.query(
    `UPDATE products p SET stock = LEAST(999, p.stock + l.qty), updated_at = now()
     FROM (SELECT product_id, SUM(qty)::int AS qty FROM order_lines WHERE order_id = ANY($1::bigint[]) GROUP BY product_id) l
     WHERE p.id = l.product_id`,
    [orderIds],
  );
}
