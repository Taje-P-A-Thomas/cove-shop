import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { ADDRESS, call, freshSchema, read, skip, sql } from './helpers.mjs';

describe('catalogue, totals and orders on the server', { skip }, () => {
  let auth, orders, products, quote, q;
  let alice, bob;
  before(async () => {
    await freshSchema('cove_test_orders');
    auth = await import('../../api/auth.ts');
    orders = await import('../../api/orders.ts');
    products = await import('../../api/products.ts');
    quote = await import('../../api/quote.ts');
    q = sql();
    const signUp = async (email) =>
      (
        await read(
          auth.POST(
            call('/api/auth', {
              method: 'POST',
              body: { action: 'signup', name: 'Buyer', email, password: 'pass word 1' },
            }),
          ),
        )
      ).body;
    alice = await signUp('alice@example.com');
    bob = await signUp('bob@example.com');
  });
  after(async () => {
    await q?.end();
    await (await import('../../server/db.ts')).closePool();
  });

  const place = (token, body) =>
    read(
      orders.POST(
        call('/api/orders', {
          method: 'POST',
          token,
          body: { deliveryId: 'standard', method: 'visa', address: ADDRESS, ...body },
        }),
      ),
    );
  const stock = async (id) => (await q.query('SELECT stock FROM products WHERE id = $1', [id])).rows[0].stock;

  it('seeds the catalogue from the app’s products, with prices and stock in Postgres', async () => {
    const { body } = await read(products.GET(call('/api/products')));
    assert.equal(body.products.length, 16);
    assert.deepEqual(
      body.products.find((p) => p.id === 'runner'),
      { id: 'runner', price: 15900, was: 18900, stock: 18 },
    );
  });

  it('prices a bag on the server, delivery fee and promo included', async () => {
    const lines = [
      { productId: 'powerbank', qty: 1 },
      { productId: 'earbuds', color: 'White', qty: 1 },
    ];
    const { body } = await read(
      quote.POST(call('/api/quote', { method: 'POST', body: { lines, promo: 'cove10', deliveryId: 'standard' } })),
    );
    assert.equal(body.quote.subtotal, 16800);
    assert.equal(body.quote.discount, 1680);
    assert.equal(body.quote.delivery, 0);
    assert.equal(body.quote.total, 15120);
    assert.equal(body.quote.promo, 'COVE10');
    assert.equal(body.quote.usd, 94.5);
    const express = await read(
      quote.POST(
        call('/api/quote', { method: 'POST', body: { lines: [{ productId: 'tote', qty: 1 }], deliveryId: 'express' } }),
      ),
    );
    assert.equal(express.body.quote.delivery, 1800);
    assert.deepEqual(express.body.quote.problems, []);
    const short = await read(
      quote.POST(call('/api/quote', { method: 'POST', body: { lines: [{ productId: 'mug', qty: 4 }] } })),
    );
    assert.deepEqual(short.body.quote.problems, [
      { productId: 'mug', message: 'Only 3 left of Blue Mountain Coffee Mug Set.' },
    ]);
  });

  it('checks sizes, colours, quantities and promo codes', async () => {
    const bad = (body) => read(quote.POST(call('/api/quote', { method: 'POST', body })));
    assert.equal(
      (await bad({ lines: [{ productId: 'runner', color: 'Sky', qty: 1 }] })).body.error,
      'Pick a size for Blue Mountain Trail Runner.',
    );
    assert.match(
      (await bad({ lines: [{ productId: 'runner', size: '10', color: 'Pink', qty: 1 }] })).body.error,
      /doesn't come in Pink/,
    );
    assert.equal((await bad({ lines: [{ productId: 'mug', qty: 0 }] })).status, 400);
    assert.equal((await bad({ lines: [] })).body.error, 'Your bag is empty.');
    assert.match((await bad({ lines: [{ productId: 'mug', qty: 1 }], promo: 'FREEMONEY' })).body.error, /isn't valid/);
  });

  it('needs a sign-in to place or read orders', async () => {
    assert.equal((await read(orders.GET(call('/api/orders')))).status, 401);
    assert.equal((await place(undefined, { lines: [{ productId: 'mug', qty: 1 }] })).status, 401);
  });

  it('places an order, takes the stock and prices it on the server', async () => {
    const before = await stock('candle');
    const { status, body } = await place(alice.token, {
      lines: [{ productId: 'candle', qty: 2 }],
      expectedTotal: 7800,
    });
    assert.equal(status, 201);
    assert.equal(body.order.status, 'placed');
    assert.equal(body.order.payment, 'demo');
    assert.equal(body.order.total, 3500 * 2 + 800);
    assert.match(body.order.number, /^CV-\d{5}$/);
    assert.deepEqual(
      body.order.events.map((e) => e.status),
      ['placed'],
    );
    assert.equal(await stock('candle'), before - 2);
  });

  it('refuses an order the stock room can’t fill, and leaves stock untouched', async () => {
    const before = await stock('mug');
    const { status, body } = await place(alice.token, {
      lines: [
        { productId: 'mug', qty: 2 },
        { productId: 'candle', qty: 1 },
        { productId: 'mug', qty: 2 },
      ],
    });
    assert.equal(status, 409);
    assert.equal(body.code, 'stock');
    assert.equal(await stock('mug'), before);
    const sold = await place(alice.token, { lines: [{ productId: 'mug', qty: 3 }] });
    assert.equal(sold.status, 201);
    assert.equal(await stock('mug'), 0);
    assert.match((await place(alice.token, { lines: [{ productId: 'mug', qty: 1 }] })).body.error, /sold out/);
  });

  it('refuses when the total the buyer saw is out of date', async () => {
    const r = await place(alice.token, { lines: [{ productId: 'tote', qty: 1 }], expectedTotal: 1 });
    assert.equal(r.status, 409);
    assert.equal(r.body.code, 'price_changed');
  });

  it('needs an address for delivery but not for pickup', async () => {
    const noAddress = await place(alice.token, { lines: [{ productId: 'tote', qty: 1 }], address: { name: 'A' } });
    assert.equal(noAddress.body.error, 'Fill in every address field first.');
    const pickup = await place(alice.token, {
      lines: [{ productId: 'tote', qty: 1 }],
      deliveryId: 'pickup',
      method: 'cod',
      address: undefined,
    });
    assert.equal(pickup.status, 201);
    assert.equal(pickup.body.order.address, null);
    assert.equal(pickup.body.order.payment, 'on_delivery');
    assert.equal(pickup.body.order.delivery, 0);
  });

  it('keeps each account’s orders to itself', async () => {
    const mine = await place(alice.token, { lines: [{ productId: 'slides', size: '8', color: 'Lilac', qty: 1 }] });
    const id = mine.body.order.id;
    assert.equal((await read(orders.GET(call(`/api/orders?id=${id}`, { token: bob.token })))).status, 404);
    const cancel = await read(
      orders.POST(call('/api/orders', { method: 'POST', token: bob.token, body: { action: 'cancel', id } })),
    );
    assert.equal(cancel.status, 404);
    const list = await read(orders.GET(call('/api/orders', { token: bob.token })));
    assert.deepEqual(list.body.orders, []);
    const aliceList = await read(orders.GET(call('/api/orders', { token: alice.token })));
    assert.ok(aliceList.body.orders.length >= 4);
    assert.ok(aliceList.body.orders.every((o, i, a) => i === 0 || Number(a[i - 1].id) > Number(o.id)));
  });

  it('cancels while still in the shop and puts the stock back', async () => {
    const before = await stock('speaker');
    const { body } = await place(alice.token, { lines: [{ productId: 'speaker', color: 'Red', qty: 2 }] });
    assert.equal(await stock('speaker'), before - 2);
    const cancelled = await read(
      orders.POST(
        call('/api/orders', { method: 'POST', token: alice.token, body: { action: 'cancel', id: body.order.id } }),
      ),
    );
    assert.equal(cancelled.body.order.status, 'cancelled');
    assert.equal(cancelled.body.order.payment, 'refunded');
    assert.equal(await stock('speaker'), before);
    const again = await read(
      orders.POST(
        call('/api/orders', { method: 'POST', token: alice.token, body: { action: 'cancel', id: body.order.id } }),
      ),
    );
    assert.equal(again.status, 409);
  });

  it('moves untouched orders along the timeline over time, and then can’t cancel them', async () => {
    const { body } = await place(alice.token, { lines: [{ productId: 'watch', color: 'Olive strap', qty: 1 }] });
    await q.query(`UPDATE orders SET placed_at = now() - interval '250 seconds' WHERE id = $1`, [body.order.id]);
    await q.query(`UPDATE order_events SET at = now() - interval '250 seconds' WHERE order_id = $1`, [body.order.id]);
    const read1 = await read(orders.GET(call(`/api/orders?id=${body.order.id}`, { token: alice.token })));
    assert.equal(read1.body.order.status, 'out');
    assert.deepEqual(
      read1.body.order.events.map((e) => e.status),
      ['placed', 'packed', 'out'],
    );
    const cancel = await read(
      orders.POST(
        call('/api/orders', { method: 'POST', token: alice.token, body: { action: 'cancel', id: body.order.id } }),
      ),
    );
    assert.equal(cancel.status, 409);
    assert.match(cancel.body.error, /on its way/);
  });

  it('pages through order history', async () => {
    const { listOrders, PAGE_SIZE } = await import('../../server/orders.ts');
    const user = { id: alice.user.id, email: '', name: '', role: 'customer' };
    await q.query('DELETE FROM rate_limits');
    for (let i = 0; i < PAGE_SIZE; i++) await place(alice.token, { lines: [{ productId: 'cocoa-butter', qty: 1 }] });
    const first = await listOrders(user);
    assert.equal(first.orders.length, PAGE_SIZE);
    assert.equal(first.more, true);
    const second = await listOrders(user, first.orders.at(-1).id);
    assert.ok(second.orders.length > 0 && Number(second.orders[0].id) < Number(first.orders.at(-1).id));
  });
});
