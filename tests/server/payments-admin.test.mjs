import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { ADDRESS, call, freshSchema, read, skip, sql } from './helpers.mjs';

describe('PayPal sandbox payments and the shop owner view', { skip }, () => {
  let auth, orders, admin, checkout, q;
  let buyer, demo, owner;
  before(async () => {
    await freshSchema('cove_test_payments');
    auth = await import('../../api/auth.ts');
    orders = await import('../../api/orders.ts');
    admin = await import('../../api/admin.ts');
    checkout = await import('../../server/checkout.ts');
    q = sql();
    const signUp = async (email) =>
      (
        await read(
          auth.POST(
            call('/api/auth', {
              method: 'POST',
              body: { action: 'signup', name: 'Shopper', email, password: 'pass word 1' },
            }),
          ),
        )
      ).body;
    buyer = await signUp('buyer@example.com');
    process.env.OWNER_EMAILS = 'owner@example.com';
    owner = await signUp('owner@example.com');
    delete process.env.OWNER_EMAILS;
    demo = (await read(auth.POST(call('/api/auth', { method: 'POST', body: { action: 'demo' } })))).body;
  });
  after(async () => {
    await q?.end();
    await (await import('../../server/db.ts')).closePool();
  });

  const place = (session, body = {}) =>
    read(
      orders.POST(
        call('/api/orders', {
          method: 'POST',
          token: session.token,
          body: {
            lines: [{ productId: 'powerbank', qty: 1 }],
            deliveryId: 'standard',
            method: 'visa',
            address: ADDRESS,
            ...body,
          },
        }),
      ),
    );
  const verified = async () => ({ ok: true, status: 'verified' });

  it('holds a PayPal order unpaid until the server has checked the payment', async () => {
    const { body } = await place(buyer, { method: 'paypal' });
    const o = body.order;
    assert.equal(o.status, 'awaiting_payment');
    assert.equal(o.payment, 'awaiting');
    assert.equal(o.usd, 48.13); // J$7,700 at US$1 = J$160
    assert.match(o.paymentRef, /^COVE-/);
    let asked;
    const paid = await checkout.payOrder(buyer.user, o.id, 'PAYPAL1ORDER', async (...args) => {
      asked = args;
      return { ok: true, status: 'verified' };
    });
    assert.deepEqual(asked, ['PAYPAL1ORDER', 48.13, o.paymentRef]);
    assert.equal(paid.status, 'placed');
    assert.equal(paid.payment, 'paid');
    assert.ok(paid.placedAt);
    // Paying again with the same PayPal order is a no-op, not a second payment.
    assert.equal((await checkout.payOrder(buyer.user, o.id, 'PAYPAL1ORDER', verified)).payment, 'paid');
  });

  it('keeps the order unpaid when PayPal rejects the payment', async () => {
    const { body } = await place(buyer, { method: 'paypal' });
    await assert.rejects(
      checkout.payOrder(buyer.user, body.order.id, 'PAYPAL2ORDER', async () => ({
        ok: false,
        reason: 'amount does not match',
      })),
      (e) => e.status === 402 && /amount does not match/.test(e.message),
    );
    const again = await read(orders.GET(call(`/api/orders?id=${body.order.id}`, { token: buyer.token })));
    assert.equal(again.body.order.status, 'awaiting_payment');
  });

  it('lets one PayPal payment pay for one order only', async () => {
    const { body } = await place(buyer, { method: 'paypal' });
    await assert.rejects(
      checkout.payOrder(buyer.user, body.order.id, 'PAYPAL1ORDER', verified),
      (e) => e.code === 'paypal_used',
    );
  });

  it('marks a payment the server could not check as unchecked', async () => {
    const { body } = await place(buyer, { method: 'paypal' });
    const paid = await checkout.payOrder(buyer.user, body.order.id, 'PAYPAL3ORDER', async () => ({
      ok: true,
      status: 'unverified',
      reason: 'no secret',
    }));
    assert.equal(paid.payment, 'unchecked');
    assert.equal(paid.events.at(-1).note, 'PayPal sandbox test, not server-checked');
  });

  it('only lets the order’s own account pay it, and only PayPal orders', async () => {
    const { body } = await place(buyer, { method: 'paypal' });
    await assert.rejects(
      checkout.payOrder(demo.user, body.order.id, 'PAYPAL4ORDER', verified),
      (e) => e.status === 404,
    );
    const card = await place(buyer);
    await assert.rejects(
      checkout.payOrder(buyer.user, card.body.order.id, 'PAYPAL5ORDER', verified),
      (e) => e.code === 'not_paypal',
    );
    const api = await read(
      orders.POST(
        call('/api/orders', {
          method: 'POST',
          token: buyer.token,
          body: { action: 'pay', id: body.order.id, paypalOrderId: 'bad id' },
        }),
      ),
    );
    assert.equal(api.status, 400);
  });

  it('lets unpaid PayPal orders go after 30 minutes and restocks them', async () => {
    const stock = async () => (await q.query(`SELECT stock FROM products WHERE id = 'powerbank'`)).rows[0].stock;
    const { body } = await place(buyer, { method: 'paypal', lines: [{ productId: 'powerbank', qty: 2 }] });
    const held = await stock();
    await q.query(`UPDATE orders SET created_at = now() - interval '31 minutes' WHERE id = $1`, [body.order.id]);
    const list = await read(orders.GET(call('/api/orders', { token: buyer.token })));
    assert.equal(list.body.orders.find((o) => o.id === body.order.id).status, 'cancelled');
    assert.equal(await stock(), held + 2);
  });

  it('keeps the owner view away from customers', async () => {
    assert.equal((await read(admin.GET(call('/api/admin', { token: buyer.token })))).status, 403);
    assert.equal((await read(admin.GET(call('/api/admin')))).status, 401);
  });

  it('shows the demo account only its own orders, and lets it move them forward', async () => {
    const mine = await place(demo, { lines: [{ productId: 'candle', qty: 1 }] });
    const view = await read(admin.GET(call('/api/admin', { token: demo.token })));
    assert.equal(view.body.scope, 'demo');
    assert.deepEqual(
      view.body.queue.map((o) => o.id),
      [mine.body.order.id],
    );
    assert.ok(view.body.lowStock.some((p) => p.id === 'mug'));
    const move = (session, id, status) =>
      read(
        admin.POST(
          call('/api/admin', { method: 'POST', token: session.token, body: { action: 'status', id, status } }),
        ),
      );
    const packed = await move(demo, mine.body.order.id, 'packed');
    assert.equal(packed.body.order.status, 'packed');
    assert.equal(packed.body.order.autoAdvance, false);
    assert.equal(packed.body.order.events.at(-1).note, 'Updated by the shop');
    assert.equal((await move(demo, mine.body.order.id, 'placed')).body.code, 'backwards');
    const someoneElses = (await read(orders.GET(call('/api/orders', { token: buyer.token })))).body.orders.find(
      (o) => o.status === 'placed',
    );
    assert.equal((await move(demo, someoneElses.id, 'packed')).status, 404);
  });

  it('shows the owner every open order and skips ahead with a full timeline', async () => {
    const view = await read(admin.GET(call('/api/admin', { token: owner.token })));
    assert.equal(view.body.scope, 'all');
    assert.ok(view.body.queue.length >= 3);
    assert.ok(view.body.queue.every((o) => ['placed', 'packed', 'out', 'ready'].includes(o.status)));
    assert.ok(view.body.queue.some((o) => o.customer?.email === 'buyer@example.com'));
    assert.ok(view.body.counts.placed >= 1);
    const target = view.body.queue.find((o) => o.status === 'placed');
    const done = await read(
      admin.POST(
        call('/api/admin', {
          method: 'POST',
          token: owner.token,
          body: { action: 'status', id: target.id, status: 'delivered' },
        }),
      ),
    );
    assert.deepEqual(done.body.order.events.map((e) => e.status).slice(-3), ['packed', 'out', 'delivered']);
  });

  it('restocks low shelves, capped at 99', async () => {
    const restock = (qty) =>
      read(
        admin.POST(
          call('/api/admin', {
            method: 'POST',
            token: owner.token,
            body: { action: 'restock', productId: 'mug', qty },
          }),
        ),
      );
    assert.equal((await restock(10)).body.product.stock, 13);
    assert.equal((await restock(0)).status, 400);
    for (let i = 0; i < 2; i++) await restock(50);
    assert.equal((await restock(50)).body.product.stock, 99);
  });
});
