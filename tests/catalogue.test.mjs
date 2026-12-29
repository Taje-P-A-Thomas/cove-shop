import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { DELIVERY, PROMOS, byId, categories, products } from '../src/lib/data.ts';
import { cancelNotes, scheduleOrderNotes } from '../src/lib/notify.ts';
import { PICKUP_STAGES, STAGES, stageOf, stagesFor } from '../src/lib/store.tsx';
import * as notifications from './support/mocks/expo-notifications.mjs';

describe('catalogue', () => {
  it('has unique products in known categories', () => {
    assert.equal(new Set(products.map((p) => p.id)).size, products.length);
    const cats = new Set(categories.map((c) => c.id));
    for (const p of products) {
      assert.ok(cats.has(p.category), `${p.id} category`);
      assert.ok(Number.isInteger(p.price) && p.price > 0, `${p.id} price`);
      if (p.was !== undefined) assert.ok(p.was > p.price, `${p.id} sale price is lower`);
      assert.ok(p.rating > 0 && p.rating <= 5 && p.stock >= 0);
      for (const r of p.reviews) assert.ok(r.stars >= 1 && r.stars <= 5);
      for (const c of p.colors ?? []) assert.match(c.hex, /^#[0-9A-F]{6}$/i);
    }
  });

  it('looks products up by id', () => {
    assert.equal(byId('speaker')?.brand, 'Volume');
    assert.equal(byId('nope'), undefined);
  });

  it('offers the promo codes and delivery options the checkout uses', () => {
    assert.equal(PROMOS.COVE10.pct, 10);
    assert.equal(PROMOS.FREESHIP.freeShip, true);
    assert.deepEqual(
      DELIVERY.map((d) => d.id),
      ['standard', 'express', 'pickup'],
    );
    assert.equal(DELIVERY.find((d) => d.id === 'pickup').fee, 0);
  });
});

describe('order tracking', () => {
  const order = (over = {}) => ({ placedAt: 1_000_000, stageSeconds: 10, deliveryId: 'standard', ...over });

  it('uses pickup stages for store pickup', () => {
    assert.equal(stagesFor(order()), STAGES);
    assert.equal(stagesFor(order({ deliveryId: 'pickup' })), PICKUP_STAGES);
  });

  it('moves one stage every stageSeconds and stops at the last', () => {
    const o = order();
    assert.equal(stageOf(o, 1_000_000), 0);
    assert.equal(stageOf(o, 1_000_000 + 25_000), 2);
    assert.equal(stageOf(o, 1_000_000 + 999_000), STAGES.length - 1);
    assert.equal(stageOf(order({ deliveryId: 'pickup' }), 1_000_000 + 999_000), PICKUP_STAGES.length - 1);
  });

  it('shows cancelled orders as off the track', () => {
    assert.equal(stageOf(order({ cancelled: true }), 2_000_000), -1);
  });
});

describe('order notifications', () => {
  afterEach(() => {
    notifications.calls.length = 0;
  });

  it('schedules one update per stage after the first', async () => {
    const labels = STAGES.map((s) => s.label);
    const ids = await scheduleOrderNotes('CV-1', labels, 20);
    assert.equal(ids.length, labels.length - 1);
    const reqs = notifications.calls.filter(([n]) => n === 'scheduleNotificationAsync').map(([, r]) => r);
    assert.equal(reqs[0].content.title, 'Order CV-1: Packed');
    assert.equal(reqs[0].trigger.seconds, 20);
    assert.equal(reqs.at(-1).content.body, 'Enjoy your things! Tap to rate them.');
    assert.equal(reqs.at(-1).trigger.seconds, 20 * (labels.length - 1));
  });

  it('cancels scheduled updates', async () => {
    await cancelNotes(['x']);
    assert.deepEqual(notifications.calls, [['cancelScheduledNotificationAsync', 'x']]);
  });
});
