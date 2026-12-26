import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { FREE_SHIP_OVER, byId } from '../src/lib/data.ts';
import { priceCart } from '../src/lib/store.tsx';

const line = (productId, qty = 1) => ({ key: productId, productId, qty });

describe('cart pricing', () => {
  it('adds up lines and charges delivery under the free-delivery threshold', () => {
    const bank = byId('powerbank');
    const p = priceCart([line(bank.id, 1)], undefined, 'standard');
    assert.equal(p.subtotal, bank.price);
    assert.equal(p.discount, 0);
    assert.equal(p.delivery, 800);
    assert.equal(p.total, bank.price + 800);
    assert.equal(p.count, 1);
    assert.equal(p.toFree, FREE_SHIP_OVER - bank.price);
  });

  it('delivers free once the subtotal reaches J$15,000', () => {
    const p = priceCart([line('powerbank', 3)], undefined, 'express'); // 3 × 6,900
    assert.equal(p.subtotal, 20700);
    assert.equal(p.delivery, 0);
    assert.equal(p.toFree, 0);
    assert.equal(p.total, 20700);
  });

  it('applies COVE10 before checking the free-delivery threshold', () => {
    const over = priceCart([line('powerbank'), line('earbuds')], 'COVE10', 'standard'); // 16,800 -> 15,120
    assert.equal(over.discount, 1680);
    assert.equal(over.delivery, 0);
    assert.equal(over.total, 15120);
    const under = priceCart([line('speaker'), line('cocoa-butter')], 'COVE10', 'standard'); // 15,500 -> 13,950
    assert.equal(under.discount, 1550);
    assert.equal(under.delivery, 800);
    assert.equal(under.total, 13950 + 800);
  });

  it('gives free delivery with FREESHIP and never charges for pickup', () => {
    assert.equal(priceCart([line('powerbank')], 'FREESHIP', 'express').delivery, 0);
    assert.equal(priceCart([line('powerbank')], undefined, 'pickup').delivery, 0);
  });

  it('ignores unknown promo codes and products', () => {
    const p = priceCart([line('powerbank'), line('ghost', 4)], 'NOPE', 'standard');
    assert.equal(p.subtotal, 6900);
    assert.equal(p.discount, 0);
    assert.equal(p.count, 5);
  });

  it('totals sale savings', () => {
    const p = priceCart([line('speaker', 2)], undefined, 'standard'); // was 15,900, now 12,900
    assert.equal(p.savings, 6000);
  });
});
