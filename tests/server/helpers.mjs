// Shared set-up for the server tests. They run against a real Postgres named by TEST_DATABASE_URL
// (CI starts one; locally e.g. postgres://postgres:pg@localhost:5432/cove_shop_test) and skip
// cleanly without it. Each test file gets its own fresh Postgres schema, so files can run at once.
import pg from 'pg';

export const TEST_URL = (process.env.TEST_DATABASE_URL || '').trim();
export const skip = TEST_URL ? false : 'TEST_DATABASE_URL is not set, so the server tests are skipped';

function assertSafe(url) {
  const u = new URL(url);
  const local = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(u.hostname);
  if (!local && !/test/i.test(u.pathname)) {
    throw new Error('Server tests only run against a local database or one with "test" in its name.');
  }
}

/** Points the server at a fresh schema `name` in the test database. Call before importing server code. */
export async function freshSchema(name) {
  assertSafe(TEST_URL);
  const admin = new pg.Client({ connectionString: TEST_URL });
  await admin.connect();
  await admin.query(`DROP SCHEMA IF EXISTS ${name} CASCADE; CREATE SCHEMA ${name}`);
  await admin.end();
  const u = new URL(TEST_URL);
  u.searchParams.set('options', `-c search_path=${name}`);
  process.env.DATABASE_URL = u.toString();
}

/** A direct SQL handle on the same schema, for setting up and checking rows. */
export function sql() {
  return new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
}

let ipCounter = 0;
/** A Request for an API function, from its own made-up IP unless one is given. */
export function call(path, { method = 'GET', body, token, ip } = {}) {
  const headers = { 'x-forwarded-for': ip ?? `203.0.113.${++ipCounter % 250}` };
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (token) headers.authorization = `Bearer ${token}`;
  return new Request(`http://localhost${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export async function read(responsePromise) {
  const res = await responsePromise;
  return { status: res.status, body: await res.json() };
}

export const ADDRESS = {
  name: 'Test Buyer',
  phone: '876-555-0100',
  line1: '1 Test Road',
  area: 'Mona',
  parish: 'St. Andrew',
};
