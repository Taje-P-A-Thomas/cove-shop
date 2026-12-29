// Fixed-window rate limits kept in Postgres, so they hold across every server instance.
// Buckets are a SHA-256 of the action and the caller's IP, so no IP address is stored.
import { createHash } from 'node:crypto';
import type { Db } from './db';
import { HttpError } from './http';

export type Limit = { name: string; max: number; windowSeconds: number };

/** Sign in, sign up and the demo account: 10 tries per IP every 10 minutes. */
export const SIGN_IN_LIMIT: Limit = { name: 'sign-in', max: 10, windowSeconds: 600 };
/** Order placing: plenty for a real shopper, not enough to empty the stock room. */
export const ORDER_LIMIT: Limit = { name: 'orders', max: 20, windowSeconds: 600 };

/** Counts one hit for `key` and throws 429 (with Retry-After) once the window's limit is passed. */
export async function hit(dbc: Db, limit: Limit, key: string) {
  const bucket = createHash('sha256').update(`${limit.name}|${key}`).digest('hex');
  const { rows } = await dbc.query<{ hits: number; retry: number }>(
    `INSERT INTO rate_limits (bucket, window_start, hits) VALUES ($1, now(), 1)
     ON CONFLICT (bucket) DO UPDATE SET
       hits = CASE WHEN rate_limits.window_start < now() - make_interval(secs => $2) THEN 1 ELSE rate_limits.hits + 1 END,
       window_start = CASE WHEN rate_limits.window_start < now() - make_interval(secs => $2)
         THEN now() ELSE rate_limits.window_start END
     RETURNING hits, CEIL(EXTRACT(EPOCH FROM (window_start + make_interval(secs => $2) - now())))::int AS retry`,
    [bucket, limit.windowSeconds],
  );
  const { hits, retry } = rows[0];
  if (hits > limit.max) {
    const minutes = Math.max(1, Math.ceil(retry / 60));
    throw new HttpError(
      429,
      `Too many tries. Wait ${minutes} minute${minutes === 1 ? '' : 's'} and try again.`,
      'rate_limited',
      { 'retry-after': String(Math.max(1, retry)) },
    );
  }
}
