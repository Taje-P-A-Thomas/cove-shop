// The app side of the shop's server: the API client's offline handling, server orders on screen,
// the live catalogue overlay and the checks shared with the server.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { API_BASE, ApiFailure, request } from '../src/lib/api.ts';
import { applyLiveCatalogue, byId } from '../src/lib/data.ts';
import { canCancel, isActive, paymentLabel, stageOf, stageTime, statusText } from '../src/lib/orderView.ts';
import { normalisePromo, priceLines } from '../src/lib/pricing.ts';
import { fromApiOrder, serverId } from '../src/lib/serverOrders.ts';
import { canCancelStatus, nextStage, statusLabel } from '../src/lib/stages.ts';
import { cleanAddress, emailProblem, nameProblem, passwordProblem } from '../src/lib/validation.ts';

const reply =
  (body, status = 200) =>
  async () =>
    new Response(JSON.stringify(body), { status });

describe('API client', () => {
  it('calls the web preview from a phone', () => {
    assert.equal(API_BASE, 'https://cove-shop-phi.vercel.app');
  });

  it('sends the session token and JSON body', async () => {
    let seen;
    const fetchImpl = async (url, init) => {
      seen = { url, init };
      return new Response(JSON.stringify({ ok: true, n: 1 }));
    };
    const out = await request('/api/x', { method: 'POST', body: { a: 1 }, token: 'tok', fetchImpl });
    assert.equal(out.n, 1);
    assert.equal(seen.url, 'https://cove-shop-phi.vercel.app/api/x');
    assert.equal(seen.init.headers.authorization, 'Bearer tok');
    assert.equal(seen.init.body, '{"a":1}');
  });

  it('treats no network, a 503 and a non-API page as offline', async () => {
    const offline = async (fetchImpl) => {
      const e = await request('/api/x', { fetchImpl }).catch((err) => err);
      assert.ok(e instanceof ApiFailure);
      return e.offline;
    };
    assert.equal(await offline(async () => Promise.reject(new TypeError('Network request failed'))), true);
    assert.equal(await offline(reply({ ok: false, error: 'no db', code: 'offline' }, 503)), true);
    assert.equal(await offline(async () => new Response('<html>', { status: 404 })), true);
  });

  it('passes on the server’s own message for a refusal', async () => {
    const e = await request('/api/x', {
      fetchImpl: reply({ ok: false, error: 'Only 2 left.', code: 'stock' }, 409),
    }).catch((x) => x);
    assert.equal(e.message, 'Only 2 left.');
    assert.equal(e.status, 409);
    assert.equal(e.code, 'stock');
    assert.equal(e.offline, false);
  });
});

const apiOrder = (over = {}) => ({
  id: '42',
  number: 'CV-10542',
  status: 'packed',
  deliveryId: 'standard',
  method: 'visa',
  payment: 'demo',
  lines: [{ productId: 'candle', name: 'Blue Mahoe Candle', qty: 2, price: 3500 }],
  subtotal: 7000,
  discount: 0,
  delivery: 800,
  total: 7800,
  address: null,
  createdAt: '2026-12-29T10:00:00.000Z',
  placedAt: '2026-12-29T10:00:00.000Z',
  events: [
    { status: 'placed', at: '2026-12-29T10:00:00.000Z' },
    { status: 'packed', at: '2026-12-29T10:02:00.000Z' },
  ],
  autoAdvance: true,
  ...over,
});

describe('server orders on screen', () => {
  it('maps an API order to the app’s order and back to its id', () => {
    const o = fromApiOrder(apiOrder());
    assert.equal(o.id, 's42');
    assert.equal(serverId(o.id), '42');
    assert.equal(serverId('o-local'), null);
    assert.equal(o.lines[0].key, '42-0');
    assert.equal(o.placedAt, Date.parse('2026-12-29T10:00:00.000Z'));
    assert.equal(o.address.name, '');
  });

  it('reads the stage and times from the server, not the clock', () => {
    const o = fromApiOrder(apiOrder());
    assert.equal(stageOf(o, Date.now() + 1e9), 1);
    assert.equal(statusText(o), 'Packed');
    assert.equal(stageTime(o, 1).toISOString(), '2026-12-29T10:02:00.000Z');
    assert.equal(stageTime(o, 2), null);
    assert.equal(canCancel(o), true);
    assert.equal(isActive(o), true);
    const out = fromApiOrder(apiOrder({ status: 'out' }));
    assert.equal(canCancel(out), false);
    const done = fromApiOrder(apiOrder({ status: 'delivered' }));
    assert.equal(isActive(done), false);
  });

  it('shows PayPal orders waiting for payment, paid, unchecked and refunded', () => {
    const waiting = fromApiOrder(
      apiOrder({ status: 'awaiting_payment', method: 'paypal', payment: 'awaiting', placedAt: null }),
    );
    assert.equal(statusText(waiting), 'Waiting for PayPal payment');
    assert.equal(stageOf(waiting), 0);
    assert.equal(canCancel(waiting), true);
    assert.equal(paymentLabel(waiting), 'PayPal sandbox (waiting for payment)');
    const paid = fromApiOrder(apiOrder({ method: 'paypal', payment: 'paid', paypalOrderId: 'PP1', usd: 48.75 }));
    assert.equal(paymentLabel(paid), 'PayPal sandbox (test, checked)');
    assert.deepEqual(paid.paypal, { orderId: 'PP1', usd: 48.75, checked: true });
    assert.equal(
      paymentLabel(fromApiOrder(apiOrder({ method: 'paypal', payment: 'unchecked' }))),
      'PayPal sandbox (test, not server-checked)',
    );
    const refunded = fromApiOrder(apiOrder({ status: 'cancelled', payment: 'refunded' }));
    assert.equal(refunded.cancelled, true);
    assert.equal(paymentLabel(refunded), 'Visa 4242 (demo), refunded');
  });

  it('knows each order’s next step and when it can be cancelled', () => {
    assert.equal(nextStage('standard', 'placed'), 'packed');
    assert.equal(nextStage('standard', 'out'), 'delivered');
    assert.equal(nextStage('standard', 'delivered'), null);
    assert.equal(nextStage('pickup', 'packed'), 'ready');
    assert.equal(nextStage('standard', 'cancelled'), null);
    assert.equal(canCancelStatus('pickup', 'ready'), false);
    assert.equal(statusLabel('pickup', 'collected'), 'Collected');
  });
});

describe('live catalogue', () => {
  it('writes the server’s prices and stock over the built-in catalogue, skipping bad rows', () => {
    const mug = byId('mug');
    const before = { price: mug.price, stock: mug.stock, was: mug.was };
    try {
      assert.equal(applyLiveCatalogue([{ id: 'mug', price: 4000, was: 4200, stock: 0 }]), true);
      assert.deepEqual({ price: mug.price, stock: mug.stock, was: mug.was }, { price: 4000, stock: 0, was: 4200 });
      assert.equal(applyLiveCatalogue([{ id: 'mug', price: 4000, was: 4200, stock: 0 }]), false);
      assert.equal(
        applyLiveCatalogue([
          { id: 'mug', price: -1, was: null, stock: 5 },
          { id: 'ghost', price: 1, was: null, stock: 1 },
        ]),
        false,
      );
    } finally {
      Object.assign(mug, before);
    }
  });
});

describe('checks shared with the server', () => {
  it('prices plain lines the same way as the bag', () => {
    const t = priceLines(
      [
        { price: 6900, qty: 1 },
        { price: 3200, was: 3800, qty: 2 },
      ],
      'COVE10',
      'express',
    );
    assert.equal(t.subtotal, 13300);
    assert.equal(t.discount, 1330);
    assert.equal(t.delivery, 1800);
    assert.equal(t.savings, 1200);
    assert.equal(normalisePromo(' freeship '), 'FREESHIP');
    assert.equal(normalisePromo('nope'), undefined);
    assert.equal(normalisePromo('constructor'), undefined);
  });

  it('gives clear messages for sign-up and address mistakes', () => {
    assert.equal(emailProblem(''), 'Enter your email address.');
    assert.equal(emailProblem('a@b.co'), null);
    assert.equal(passwordProblem('1234567'), 'Use at least 8 characters for your password.');
    assert.equal(passwordProblem('x'.repeat(129)), 'Keep your password under 128 characters.');
    assert.equal(nameProblem('Al'), null);
    const ok = cleanAddress({
      name: ' Al ',
      phone: '876-555-0100',
      line1: '1 Road',
      area: 'Mona',
      parish: 'St. Andrew',
    });
    assert.equal(ok.address.name, 'Al');
    assert.equal(
      cleanAddress({ name: 'Al', phone: 'call me', line1: '1 Road', area: 'Mona', parish: 'X1' }).problem,
      "That phone number doesn't look right.",
    );
    assert.equal(cleanAddress(null).problem, 'Fill in every address field first.');
  });
});
