// Keeps orders moving without anyone watching: the demo courier moves an untouched order on one
// stage every SERVER_STAGE_SECONDS, and PayPal orders left unpaid for 30 minutes are cancelled
// with their stock put back. Both run lazily, just before orders are read.
import { SERVER_STAGE_SECONDS, stagesForDelivery, type OrderStatus } from '../src/lib/stages';
import type { DeliveryId } from '../src/lib/data';
import { transaction, type Db } from './db';
import { restock } from './orderRows';

const UNPAID_MINUTES = 30;

/** Cancels PayPal orders that were never paid and returns their items to stock. */
export async function expireUnpaid() {
  await transaction(async (client) => {
    const { rows } = await client.query<{ id: string }>(
      `UPDATE orders SET status = 'cancelled', updated_at = now()
       WHERE status = 'awaiting_payment' AND created_at < now() - make_interval(mins => $1)
       RETURNING id`,
      [UNPAID_MINUTES],
    );
    const ids = rows.map((r) => r.id);
    if (!ids.length) return;
    await restock(client, ids);
    await client.query(
      `INSERT INTO order_events (order_id, status, note)
       SELECT unnest($1::bigint[]), 'cancelled', 'PayPal payment wasn''t finished, so the order was let go'`,
      [ids],
    );
  });
}

/** How many stages an order placed at `placedAt` has moved through by `now`. */
export function dueStageIndex(deliveryId: DeliveryId, placedAt: Date, now = Date.now()) {
  const last = stagesForDelivery(deliveryId).length - 1;
  return Math.max(0, Math.min(last, Math.floor((now - placedAt.getTime()) / (SERVER_STAGE_SECONDS * 1000))));
}

/** Moves on any untouched open orders (of one user, or all when userId is null) that are due. */
export async function advanceDue(dbc: Db, userId: string | null) {
  const { rows } = await dbc.query<{ id: string; status: OrderStatus; delivery_id: DeliveryId; placed_at: Date }>(
    `SELECT id, status, delivery_id, placed_at FROM orders
     WHERE auto_advance AND placed_at IS NOT NULL
       AND status IN ('placed', 'packed', 'out', 'ready') AND ($1::bigint IS NULL OR user_id = $1)
     ORDER BY placed_at LIMIT 100`,
    [userId],
  );
  for (const o of rows) {
    const stages = stagesForDelivery(o.delivery_id);
    const from = stages.findIndex((s) => s.key === o.status);
    const to = dueStageIndex(o.delivery_id, o.placed_at);
    if (from < 0 || to <= from) continue;
    const steps = stages.slice(from + 1, to + 1);
    // The status check makes this a no-op if the shop (or another request) moved it meanwhile.
    const moved = await dbc.query(
      `UPDATE orders SET status = $2, updated_at = now() WHERE id = $1 AND status = $3 AND auto_advance`,
      [o.id, stages[to].key, o.status],
    );
    if (!moved.rowCount) continue;
    await dbc.query(
      `INSERT INTO order_events (order_id, status, at)
       SELECT $1, s.status, $2::timestamptz + make_interval(secs => s.n * $3)
       FROM unnest($4::text[], $5::int[]) AS s(status, n)`,
      [o.id, o.placed_at, SERVER_STAGE_SECONDS, steps.map((s) => s.key), steps.map((_, k) => from + 1 + k)],
    );
  }
}
