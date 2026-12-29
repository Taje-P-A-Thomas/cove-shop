import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { call, freshSchema, read, skip, sql } from './helpers.mjs';

describe('accounts and sessions', { skip }, () => {
  let auth, server, q;
  before(async () => {
    await freshSchema('cove_test_auth');
    auth = await import('../../api/auth.ts');
    server = await import('../../server/auth.ts');
    q = sql();
  });
  after(async () => {
    await q?.end();
    await (await import('../../server/db.ts')).closePool();
  });

  const signUp = (email, password = 'correct horse', name = 'Sam Buyer') =>
    read(auth.POST(call('/api/auth', { method: 'POST', body: { action: 'signup', name, email, password } })));

  it('hashes passwords with a per-user salt and checks them', async () => {
    const a = await server.hashPassword('sea breeze 1');
    const b = await server.hashPassword('sea breeze 1');
    assert.notEqual(a, b);
    assert.match(a, /^scrypt\$16384\$8\$1\$/);
    assert.equal(await server.verifyPassword('sea breeze 1', a), true);
    assert.equal(await server.verifyPassword('sea breeze 2', a), false);
    assert.equal(await server.verifyPassword('anything', 'not-a-hash'), false);
  });

  it('signs up, returns a session token and stores only its hash', async () => {
    const { status, body } = await signUp('Sam@Example.com');
    assert.equal(status, 201);
    assert.equal(body.user.email, 'sam@example.com');
    assert.equal(body.user.role, 'customer');
    assert.match(body.token, /^[A-Za-z0-9_-]{43}$/);
    const { rows } = await q.query('SELECT token_hash, expires_at FROM sessions');
    assert.equal(rows.length, 1);
    assert.notEqual(rows[0].token_hash, body.token);
    assert.equal(rows[0].token_hash, server.tokenHash(body.token));
    const days = (rows[0].expires_at - Date.now()) / 86400000;
    assert.ok(days > 29.9 && days <= 30);
    const pw = await q.query('SELECT password_hash FROM users');
    assert.ok(!pw.rows[0].password_hash.includes('correct horse'));
  });

  it('explains what is wrong with a sign-up', async () => {
    assert.equal((await signUp('bad-email')).body.error, "That email address doesn't look right.");
    assert.equal((await signUp('ok@example.com', 'short')).body.error, 'Use at least 8 characters for your password.');
    assert.equal((await signUp('ok@example.com', 'long enough', ' ')).body.error, 'Enter your name.');
    const dup = await signUp('sam@example.com');
    assert.equal(dup.status, 409);
    assert.match(dup.body.error, /already exists/);
    assert.equal((await signUp('demo@cove-shop.example')).status, 400);
  });

  it('signs in, reads the session, then signs out', async () => {
    const signIn = (password) =>
      read(
        auth.POST(
          call('/api/auth', { method: 'POST', body: { action: 'signin', email: 'sam@example.com', password } }),
        ),
      );
    const wrong = await signIn('wrong password');
    assert.equal(wrong.status, 401);
    const ok = await signIn('correct horse');
    assert.equal(ok.status, 200);
    const me = await read(auth.GET(call('/api/auth', { token: ok.body.token })));
    assert.equal(me.body.user.email, 'sam@example.com');
    await read(auth.POST(call('/api/auth', { method: 'POST', body: { action: 'signout' }, token: ok.body.token })));
    assert.equal((await read(auth.GET(call('/api/auth', { token: ok.body.token })))).status, 401);
    assert.equal((await read(auth.GET(call('/api/auth', { token: 'x'.repeat(43) })))).status, 401);
  });

  it('allows 10 sign-in tries per IP every 10 minutes', async () => {
    const ip = '198.51.100.7';
    const attempt = () =>
      read(
        auth.POST(
          call('/api/auth', {
            method: 'POST',
            ip,
            body: { action: 'signin', email: 'sam@example.com', password: 'nope nope' },
          }),
        ),
      );
    for (let i = 0; i < 10; i++) assert.equal((await attempt()).status, 401);
    const blocked = await auth.POST(
      call('/api/auth', {
        method: 'POST',
        ip,
        body: { action: 'signin', email: 'sam@example.com', password: 'correct horse' },
      }),
    );
    assert.equal(blocked.status, 429);
    assert.ok(Number(blocked.headers.get('retry-after')) > 0);
    assert.match((await blocked.json()).error, /Too many tries/);
    const { rows } = await q.query('SELECT bucket FROM rate_limits');
    assert.ok(rows.every((r) => !r.bucket.includes(ip)));
  });

  it('gives an owner role to emails listed in OWNER_EMAILS', async () => {
    process.env.OWNER_EMAILS = 'boss@example.com';
    try {
      assert.equal((await signUp('boss@example.com')).body.user.role, 'owner');
    } finally {
      delete process.env.OWNER_EMAILS;
    }
  });

  it('signs in to the shared demo account in one tap, with a sample order', async () => {
    const first = await read(auth.POST(call('/api/auth', { method: 'POST', body: { action: 'demo' } })));
    assert.equal(first.status, 200);
    assert.equal(first.body.user.role, 'demo');
    const second = await read(auth.POST(call('/api/auth', { method: 'POST', body: { action: 'demo' } })));
    assert.equal(second.body.user.id, first.body.user.id);
    const { rows } = await q.query('SELECT status FROM orders WHERE user_id = $1', [first.body.user.id]);
    assert.deepEqual(
      rows.map((r) => r.status),
      ['delivered'],
    );
    const demoPw = await read(
      auth.POST(
        call('/api/auth', {
          method: 'POST',
          body: { action: 'signin', email: 'demo@cove-shop.example', password: 'anything at all' },
        }),
      ),
    );
    assert.equal(demoPw.status, 401);
  });

  it('refuses unknown actions and bodies that are not JSON objects', async () => {
    assert.equal((await read(auth.POST(call('/api/auth', { method: 'POST', body: { action: 'hack' } })))).status, 400);
    assert.equal((await read(auth.POST(call('/api/auth', { method: 'POST', body: [1, 2] })))).status, 400);
  });
});
