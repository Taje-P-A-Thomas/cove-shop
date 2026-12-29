// The shared "Try the demo account" user. Anyone can sign in to it with one tap, so it is kept
// tidy: only its newest orders are kept, it starts with one delivered order to look at, and
// products the demo has sold out come back in stock after a few hours.
import { randomBytes } from 'node:crypto';
import type { ApiSession, ApiUser } from '../src/lib/apiTypes';
import { DEMO_EMAIL, createSession, hashPassword } from './auth';
import { transaction, type Db } from './db';

/** The demo account keeps this many orders; older ones are cleared away. */
export const DEMO_ORDER_CAP = 12;
const SOLD_OUT_RESTOCK_HOURS = 6;

export const DEMO_ADDRESS = {
  name: 'Alex Morgan',
  phone: '876-555-0142',
  line1: '12 Palm Avenue',
  area: 'Mona',
  parish: 'St. Andrew',
};

async function sampleOrder(client: Db, userId: string) {
  const { rows } = await client.query<{ id: string }>(
    `INSERT INTO orders (user_id, status, delivery_id, method, payment_status, subtotal, discount, delivery_fee, total,
       address, auto_advance, created_at, placed_at)
     VALUES ($1, 'delivered', 'standard', 'visa', 'demo', 10600, 0, 800, 11400, $2, false,
       now() - interval '9 days', now() - interval '9 days')
     RETURNING id`,
    [userId, JSON.stringify(DEMO_ADDRESS)],
  );
  const id = rows[0].id;
  await client.query(
    `INSERT INTO order_lines (order_id, line_no, product_id, name, color, size, qty, unit_price) VALUES
       ($1, 1, 'cocoa-butter', 'Raw Cocoa Body Butter', NULL, NULL, 2, 2600),
       ($1, 2, 'shades', 'Negril Polarised Sunglasses', 'Tortoise', NULL, 1, 5400)`,
    [id],
  );
  await client.query(
    `INSERT INTO order_events (order_id, status, at) VALUES
       ($1, 'placed', now() - interval '9 days'),
       ($1, 'packed', now() - interval '9 days' + interval '3 hours'),
       ($1, 'out', now() - interval '7 days'),
       ($1, 'delivered', now() - interval '6 days' - interval '4 hours')`,
    [id],
  );
}

/** Signs in to the demo account, creating it (with a sample order) the first time. */
export async function demoSession(): Promise<ApiSession> {
  return transaction(async (client) => {
    const find = () =>
      client.query<ApiUser>('SELECT id::text, email, name, role FROM users WHERE email = $1', [DEMO_EMAIL]);
    let user = (await find()).rows[0];
    if (!user) {
      // Nobody knows this password: the demo account is only reached through this one-tap route.
      const hash = await hashPassword(randomBytes(24).toString('base64url'));
      const inserted = await client.query(
        `INSERT INTO users (email, name, password_hash, role) VALUES ($1, 'Alex Morgan (demo)', $2, 'demo')
         ON CONFLICT (email) DO NOTHING`,
        [DEMO_EMAIL, hash],
      );
      user = (await find()).rows[0];
      if (inserted.rowCount) await sampleOrder(client, user.id);
    }
    await tidyDemo(client, user.id);
    return createSession(client, user);
  });
}

/** Keeps the shared demo tidy: newest DEMO_ORDER_CAP orders only, and long-sold-out shelves refilled. */
export async function tidyDemo(client: Db, demoUserId: string) {
  await client.query(
    `DELETE FROM orders WHERE user_id = $1 AND id NOT IN
       (SELECT id FROM orders WHERE user_id = $1 ORDER BY id DESC LIMIT $2)`,
    [demoUserId, DEMO_ORDER_CAP],
  );
  await client.query(
    `UPDATE products SET stock = seed_stock, updated_at = now()
     WHERE stock = 0 AND updated_at < now() - make_interval(hours => $1)`,
    [SOLD_OUT_RESTOCK_HOURS],
  );
}
