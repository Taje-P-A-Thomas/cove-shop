// A buyer's order history and cancelling. Every query is scoped to the signed-in user.
import type { ApiOrder, ApiUser } from '../src/lib/apiTypes';
import { canCancelStatus } from '../src/lib/stages';
import { db, transaction } from './db';
import { HttpError } from './http';
import { getOrder } from './checkout';
import { ORDER_COLUMNS, restock, withDetails, type OrderRow } from './orderRows';
import { advanceDue, expireUnpaid } from './progress';

export const PAGE_SIZE = 20;

/** This user's orders, newest first, PAGE_SIZE at a time (pass the last id seen as `before`). */
export async function listOrders(
  user: ApiUser,
  before?: string | null,
): Promise<{ orders: ApiOrder[]; more: boolean }> {
  if (before && !/^\d{1,15}$/.test(before)) throw new HttpError(400, 'That page link is broken.', 'invalid');
  await expireUnpaid();
  const pool = await db();
  await advanceDue(pool, user.id);
  const { rows } = await pool.query<OrderRow>(
    `SELECT ${ORDER_COLUMNS} FROM orders o WHERE o.user_id = $1 AND ($2::bigint IS NULL OR o.id < $2)
     ORDER BY o.id DESC LIMIT $3`,
    [user.id, before || null, PAGE_SIZE + 1],
  );
  return { orders: await withDetails(pool, rows.slice(0, PAGE_SIZE)), more: rows.length > PAGE_SIZE };
}

/** One order, moved on first if the demo courier is due. */
export async function readOrder(user: ApiUser, id: string) {
  const pool = await db();
  await advanceDue(pool, user.id);
  return getOrder(user, id, pool);
}

/** Cancels an order that hasn't left the shop yet, putting its items back in stock. */
export async function cancelOrder(user: ApiUser, id: string): Promise<ApiOrder> {
  const current = await readOrder(user, id);
  if (!canCancelStatus(current.deliveryId, current.status)) {
    throw new HttpError(
      409,
      current.status === 'cancelled'
        ? 'This order is already cancelled.'
        : "It's on its way, so it can't be cancelled now.",
      'not_cancellable',
    );
  }
  await transaction(async (client) => {
    const res = await client.query(
      `UPDATE orders SET status = 'cancelled', updated_at = now(),
         payment_status = CASE WHEN payment_status IN ('paid', 'unchecked', 'demo') THEN 'refunded' ELSE payment_status END
       WHERE id = $1 AND user_id = $2 AND status = $3`,
      [id, user.id, current.status],
    );
    if (!res.rowCount) throw new HttpError(409, 'This order just changed. Pull down to refresh.', 'changed');
    await restock(client, [id]);
    await client.query(
      `INSERT INTO order_events (order_id, status, note) VALUES ($1, 'cancelled', 'Cancelled by you')`,
      [id],
    );
  });
  return getOrder(user, id);
}
