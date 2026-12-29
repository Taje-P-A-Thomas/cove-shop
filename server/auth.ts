// Accounts and sessions. Passwords are hashed with scrypt and a per-user salt; sessions are random
// 32-byte tokens of which only the SHA-256 hash is stored, valid for 30 days.
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual, type ScryptOptions } from 'node:crypto';
import type { ApiSession, ApiUser, Role } from '../src/lib/apiTypes';
import { emailProblem, nameProblem, normaliseEmail, passwordProblem } from '../src/lib/validation';
import { db, isUniqueViolation, type Db } from './db';
import { bearerToken, HttpError } from './http';

const SESSION_DAYS = 30;
const KEY_LENGTH = 64;
const SCRYPT: ScryptOptions = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

/** The shared demo account's email. It can't be signed up for or signed in to with a password. */
export const DEMO_EMAIL = 'demo@cove-shop.example';

function scrypt(password: string, salt: Buffer, options: ScryptOptions = SCRYPT) {
  return new Promise<Buffer>((resolve, reject) =>
    scryptCb(password.normalize('NFKC'), salt, KEY_LENGTH, options, (err, key) => (err ? reject(err) : resolve(key))),
  );
}

/** "scrypt$N$r$p$salt$key", salt and key in base64url. */
export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt);
  return ['scrypt', SCRYPT.N, SCRYPT.r, SCRYPT.p, salt.toString('base64url'), key.toString('base64url')].join('$');
}

export async function verifyPassword(password: string, stored: string) {
  const [kind, n, r, p, salt, key] = stored.split('$');
  if (kind !== 'scrypt' || !salt || !key) return false;
  const expected = Buffer.from(key, 'base64url');
  const actual = await scrypt(password, Buffer.from(salt, 'base64url'), {
    N: Number(n),
    r: Number(r),
    p: Number(p),
    maxmem: SCRYPT.maxmem,
  });
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** A hash to check against when the email isn't known, so a missing account takes as long as a wrong password. */
let dummyHash: Promise<string> | null = null;
const dummy = () => (dummyHash ||= hashPassword(randomBytes(12).toString('hex')));

export const tokenHash = (token: string) => createHash('sha256').update(token).digest('hex');

type UserRow = { id: string; email: string; name: string; role: Role; password_hash: string };
const toUser = (r: Pick<UserRow, 'id' | 'email' | 'name' | 'role'>): ApiUser => ({
  id: String(r.id),
  email: r.email,
  name: r.name,
  role: r.role,
});

/** Emails listed in OWNER_EMAILS (comma separated) get the shop owner role. */
export function ownerEmails(env: Record<string, string | undefined> = process.env) {
  return (env.OWNER_EMAILS || '')
    .split(',')
    .map((e) => normaliseEmail(e))
    .filter(Boolean);
}

export async function createSession(dbc: Db, user: ApiUser): Promise<ApiSession> {
  const token = randomBytes(32).toString('base64url');
  const { rows } = await dbc.query<{ expires_at: Date }>(
    `INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + make_interval(days => $3))
     RETURNING expires_at`,
    [tokenHash(token), user.id, SESSION_DAYS],
  );
  // Tidy up: expired sessions and rate-limit windows from yesterday are of no use to anyone.
  await dbc.query('DELETE FROM sessions WHERE expires_at < now()');
  await dbc.query("DELETE FROM rate_limits WHERE window_start < now() - interval '1 day'");
  return { token, expiresAt: rows[0].expires_at.toISOString(), user };
}

export async function signUp(body: Record<string, unknown>): Promise<ApiSession> {
  const email = normaliseEmail(body.email);
  const problem = nameProblem(body.name) || emailProblem(email) || passwordProblem(body.password);
  if (problem) throw new HttpError(400, problem, 'invalid');
  if (email === DEMO_EMAIL) throw new HttpError(400, 'That email is kept for the demo account.', 'invalid');
  const role: Role = ownerEmails().includes(email) ? 'owner' : 'customer';
  const hash = await hashPassword(body.password as string);
  const pool = await db();
  try {
    const { rows } = await pool.query<UserRow>(
      `INSERT INTO users (email, name, password_hash, role) VALUES ($1, $2, $3, $4)
       RETURNING id, email, name, role`,
      [email, (body.name as string).trim(), hash, role],
    );
    return createSession(pool, toUser(rows[0]));
  } catch (e) {
    if (isUniqueViolation(e))
      throw new HttpError(409, 'An account with that email already exists. Sign in instead.', 'exists');
    throw e;
  }
}

export async function signIn(body: Record<string, unknown>): Promise<ApiSession> {
  const email = normaliseEmail(body.email);
  const password = typeof body.password === 'string' ? body.password : '';
  const problem = emailProblem(email) || (password ? null : 'Enter your password.');
  if (problem) throw new HttpError(400, problem, 'invalid');
  const pool = await db();
  const { rows } = await pool.query<UserRow>(
    'SELECT id, email, name, role, password_hash FROM users WHERE email = $1 AND role <> $2',
    [email, 'demo'],
  );
  const row = rows[0];
  const ok = await verifyPassword(password, row?.password_hash ?? (await dummy()));
  if (!row || !ok) throw new HttpError(401, 'That email and password don’t match an account.', 'bad_credentials');
  if (row.role === 'customer' && ownerEmails().includes(email)) {
    await pool.query("UPDATE users SET role = 'owner' WHERE id = $1", [row.id]);
    row.role = 'owner';
  }
  return createSession(pool, toUser(row));
}

/** The signed-in user for this request, or null (no token, unknown token or expired). */
export async function currentUser(request: Request): Promise<ApiUser | null> {
  const token = bearerToken(request);
  if (!token) return null;
  const pool = await db();
  const { rows } = await pool.query<UserRow>(
    `SELECT u.id, u.email, u.name, u.role FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [tokenHash(token)],
  );
  return rows[0] ? toUser(rows[0]) : null;
}

/** Like currentUser, but a 401 when nobody is signed in. */
export async function requireUser(request: Request) {
  const user = await currentUser(request);
  if (!user) throw new HttpError(401, 'Sign in again to see your account.', 'signed_out');
  return user;
}

export async function signOut(request: Request) {
  const token = bearerToken(request);
  if (token) await (await db()).query('DELETE FROM sessions WHERE token_hash = $1', [tokenHash(token)]);
}
