// One small Postgres pool per server instance, the schema created on first use, and a helper for
// transactions. DATABASE_URL is set on Vercel; without it every route answers 503 and the app
// carries on in its on-device mode.
import pg from 'pg';
import { HttpError } from './http';
import { SCHEMA_SQL, SEED_SQL, seedRows } from './schema';

export type Db = pg.Pool | pg.PoolClient;

let pool: pg.Pool | null = null;
let schemaReady: Promise<void> | null = null;

const isLocal = (url: string) => /@(localhost|127\.0\.0\.1|\[::1\])(:\d+)?\//.test(url);

/** The pool, created on first use. Throws a 503 HttpError when no database is set up. */
export function getPool() {
  const url = (process.env.DATABASE_URL || '').trim();
  if (!url)
    throw new HttpError(503, 'The shop server has no database yet, so the app is saving on this device.', 'offline');
  if (!pool) {
    pool = new pg.Pool({
      connectionString: withoutSslMode(url),
      max: 3,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 8_000,
      ssl: isLocal(url) ? false : true,
    });
    // An idle client dropping (Neon suspends idle computes) must not crash the function.
    pool.on('error', (e) => console.error(`[db] idle client error: ${e.message}`));
  }
  return pool;
}

async function migrate(p: pg.Pool) {
  const client = await p.connect();
  try {
    await client.query('BEGIN');
    // Two cold starts at once would race on CREATE TABLE; the lock makes the second one wait.
    await client.query('SELECT pg_advisory_xact_lock(7262011)');
    await client.query(SCHEMA_SQL);
    const rows = seedRows();
    const cols = rows[0].map((_, i) => rows.map((r) => r[i]));
    await client.query(SEED_SQL, cols);
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

/** The pool with the schema in place (created and seeded once per server instance). */
export async function db() {
  const p = getPool();
  if (!schemaReady) {
    schemaReady = migrate(p).catch((e) => {
      schemaReady = null;
      throw e;
    });
  }
  await schemaReady;
  return p;
}

/** Runs `fn` in one transaction: committed if it returns, rolled back if it throws. */
export async function transaction<T>(fn: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await (await db()).connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

/** Closes the pool (tests). */
export async function closePool() {
  const p = pool;
  pool = null;
  schemaReady = null;
  await p?.end();
}

/** Postgres error code for a unique-constraint clash. */
export const isUniqueViolation = (e: unknown, constraint?: string) => {
  const err = e as { code?: string; constraint?: string };
  return err?.code === '23505' && (!constraint || err.constraint === constraint);
};

/**
 * The database URL with any sslmode taken out (sslmode=disable is kept), so the `ssl` setting
 * passed to the pool decides TLS: hosted databases such as Neon connect with the certificate
 * checked. pg would otherwise let the URL's sslmode replace that setting, and it logs a security
 * warning that sslmode=require will mean something weaker in its next major version.
 */
export function withoutSslMode(url: string): string {
  try {
    const parsed = new URL(url);
    if (parsed.searchParams.get('sslmode') === 'disable') return url;
    parsed.searchParams.delete('sslmode');
    return parsed.toString();
  } catch {
    return url;
  }
}
