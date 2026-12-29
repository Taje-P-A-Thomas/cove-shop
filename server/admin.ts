// The shop owner view: orders to pack and send, moving an order to its next step, and the
// low-stock shelf. Owners (OWNER_EMAILS) see every order. The demo account gets a sandboxed view
// of the same screen that only lists and moves the demo account's own orders.
import type { ApiAdmin, ApiOrder, ApiUser } from '../src/lib/apiTypes';
import { stageIndex, stagesForDelivery, type OrderStatus } from '../src/lib/stages';
import { db, transaction } from './db';
import { HttpError } from './http';
import { ORDER_COLUMNS, withDetails, type OrderRow } from './orderRows';
import { advanceDue, expireUnpaid } from './progress';

export const LOW_STOCK = 5;
const QUEUE_SIZE = 50;

function scopeOf(user: ApiUser): { scope: 'all' | 'demo'; userId: string | null } {
  if (user.role === 'owner') return { scope: 'all', userId: null };
  if (user.role === 'demo') return { scope: 'demo', userId: user.id };
  throw new HttpError(403, 'The shop owner view is for the shop’s owner.', 'forbidden');
}

/** Open orders oldest first (the next to pack is at the top), counts by status and low stock. */
export async function ownerView(user: ApiUser): Promise<ApiAdmin> {
  const { scope, userId } = scopeOf(user);
  await expireUnpaid();
  const pool = await db();
  await advanceDue(pool, userId);
  const [queue, counts, low] = await Promise.all([
    pool.query<OrderRow>(
      `SELECT ${ORDER_COLUMNS}, u.name AS customer_name, u.email AS customer_email
       FROM orders o JOIN users u ON u.id = o.user_id
       WHERE o.status IN ('placed', 'packed', 'out', 'ready') AND ($1::bigint IS NULL OR o.user_id = $1)
       ORDER BY o.placed_at, o.id LIMIT $2`,
      [userId, QUEUE_SIZE],
    ),
    pool.query<{ status: OrderStatus; n: number }>(
      `SELECT status, COUNT(*)::int AS n FROM orders WHERE ($1::bigint IS NULL OR user_id = $1) GROUP BY status`,
      [userId],
    ),
    pool.query<{ id: string; name: string; stock: number }>(
      'SELECT id, name, stock FROM products WHERE stock <= $1 ORDER BY stock, name',
      [LOW_STOCK],
    ),
  ]);
  return {
    scope,
    counts: Object.fromEntries(counts.rows.map((r) => [r.status, r.n])),
    queue: await withDetails(pool, queue.rows, { customer: true }),
    lowStock: low.rows,
  };
}

/** Moves an order forward to `status` (never backwards). The demo courier then leaves it alone. */
export async function setStatus(user: ApiUser, orderId: unknown, status: unknown): Promise<ApiOrder> {
  const { userId } = scopeOf(user);
  if (typeof orderId !== 'string' || !/^\d{1,15}$/.test(orderId)) throw new HttpError(400, 'Pick an order.', 'invalid');
  return transaction(async (client) => {
    const { rows } = await client.query<OrderRow>(
      `SELECT ${ORDER_COLUMNS} FROM orders o WHERE o.id = $1 AND ($2::bigint IS NULL OR o.user_id = $2) FOR UPDATE`,
      [orderId, userId],
    );
    const order = rows[0];
    if (!order) throw new HttpError(404, "That order isn't in this shop view.", 'not_found');
    const from = stageIndex(order.delivery_id, order.status);
    const to = stageIndex(order.delivery_id, status as OrderStatus);
    if (from < 0) throw new HttpError(409, 'Only paid, open orders can be moved.', 'not_open');
    if (to <= from) throw new HttpError(409, 'Orders only move forward. Pick a later step.', 'backwards');
    const steps = stagesForDelivery(order.delivery_id).slice(from + 1, to + 1);
    await client.query(`UPDATE orders SET status = $2, auto_advance = false, updated_at = now() WHERE id = $1`, [
      orderId,
      status,
    ]);
    await client.query(
      `INSERT INTO order_events (order_id, status, note) SELECT $1, unnest($2::text[]), 'Updated by the shop'`,
      [orderId, steps.map((s) => s.key)],
    );
    const fresh = await client.query<OrderRow>(
      `SELECT ${ORDER_COLUMNS}, u.name AS customer_name, u.email AS customer_email
       FROM orders o JOIN users u ON u.id = o.user_id WHERE o.id = $1`,
      [orderId],
    );
    return (await withDetails(client, fresh.rows, { customer: true }))[0];
  });
}

/** Adds stock to a product (up to 99 on the shelf). Open to the demo view too: it's a sandbox shop. */
export async function restockProduct(user: ApiUser, productId: unknown, qty: unknown) {
  scopeOf(user);
  const n = Number(qty);
  if (typeof productId !== 'string' || !Number.isInteger(n) || n < 1 || n > 50) {
    throw new HttpError(400, 'Restock between 1 and 50 at a time.', 'invalid');
  }
  const { rows } = await (
    await db()
  ).query<{ id: string; name: string; stock: number }>(
    'UPDATE products SET stock = LEAST(99, stock + $2), updated_at = now() WHERE id = $1 RETURNING id, name, stock',
    [productId, n],
  );
  if (!rows[0]) throw new HttpError(404, 'That product isn’t in the catalogue.', 'not_found');
  return rows[0];
}
