// The shop's Postgres tables, created on first use. Every statement is idempotent, so running it
// again (or from two cold starts at once, under the advisory lock in db.ts) changes nothing.
import { products } from '../src/lib/data';

export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id bigserial PRIMARY KEY,
  email text NOT NULL UNIQUE,
  name text NOT NULL,
  password_hash text NOT NULL,
  role text NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'owner', 'demo')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash text PRIMARY KEY,
  user_id bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions (user_id);
CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions (expires_at);
CREATE TABLE IF NOT EXISTS rate_limits (
  bucket text PRIMARY KEY,
  window_start timestamptz NOT NULL,
  hits integer NOT NULL
);
CREATE TABLE IF NOT EXISTS products (
  id text PRIMARY KEY,
  name text NOT NULL,
  brand text NOT NULL,
  category text NOT NULL,
  price integer NOT NULL CHECK (price > 0),
  was_price integer CHECK (was_price IS NULL OR was_price > price),
  stock integer NOT NULL CHECK (stock >= 0 AND stock <= 999),
  seed_stock integer NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS orders (
  id bigserial PRIMARY KEY,
  user_id bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN
    ('awaiting_payment', 'placed', 'packed', 'out', 'delivered', 'ready', 'collected', 'cancelled')),
  delivery_id text NOT NULL CHECK (delivery_id IN ('standard', 'express', 'pickup')),
  method text NOT NULL CHECK (method IN ('visa', 'mc', 'cod', 'paypal')),
  payment_status text NOT NULL CHECK (payment_status IN
    ('awaiting', 'paid', 'unchecked', 'demo', 'on_delivery', 'refunded')),
  payment_ref text UNIQUE,
  paypal_order_id text UNIQUE,
  usd_cents integer CHECK (usd_cents IS NULL OR usd_cents > 0),
  subtotal integer NOT NULL CHECK (subtotal >= 0),
  discount integer NOT NULL CHECK (discount >= 0),
  delivery_fee integer NOT NULL CHECK (delivery_fee >= 0),
  total integer NOT NULL CHECK (total >= 0),
  promo text,
  address jsonb,
  auto_advance boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  placed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS orders_user_idx ON orders (user_id, id DESC);
CREATE INDEX IF NOT EXISTS orders_open_idx ON orders (status, placed_at)
  WHERE status NOT IN ('delivered', 'collected', 'cancelled');
CREATE TABLE IF NOT EXISTS order_lines (
  order_id bigint NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  line_no smallint NOT NULL,
  product_id text NOT NULL REFERENCES products(id),
  name text NOT NULL,
  color text,
  size text,
  qty integer NOT NULL CHECK (qty BETWEEN 1 AND 99),
  unit_price integer NOT NULL CHECK (unit_price > 0),
  PRIMARY KEY (order_id, line_no)
);
CREATE TABLE IF NOT EXISTS order_events (
  id bigserial PRIMARY KEY,
  order_id bigint NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status text NOT NULL,
  note text,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS order_events_order_idx ON order_events (order_id, at);
`;

/** The catalogue rows the shop starts with: every product in src/lib/data.ts, at its listed price and stock. */
export function seedRows() {
  return products.map((p) => [p.id, p.name, p.brand, p.category, p.price, p.was ?? null, p.stock]);
}

export const SEED_SQL = `
INSERT INTO products (id, name, brand, category, price, was_price, stock, seed_stock)
SELECT * , s.stock FROM unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::int[], $6::int[], $7::int[])
  AS s(id, name, brand, category, price, was_price, stock)
ON CONFLICT (id) DO NOTHING`;
