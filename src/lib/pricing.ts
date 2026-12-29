// Bag pricing, shared by the app (instant totals) and the shop's server (the totals that count).
// The server passes in the prices it holds in Postgres; the app passes in its catalogue's prices.
import { DELIVERY, FREE_SHIP_OVER, PROMOS, type DeliveryId } from './data';

export type PriceLine = { price: number; was?: number | null; qty: number };
export type Totals = {
  subtotal: number;
  discount: number;
  delivery: number;
  total: number;
  count: number;
  toFree: number;
  savings: number;
};

export const isDeliveryId = (raw: unknown): raw is DeliveryId =>
  typeof raw === 'string' && DELIVERY.some((d) => d.id === raw);

/** A promo code written any way ("cove10 ") as the shop knows it, or undefined when it isn't a code. */
export function normalisePromo(raw: unknown) {
  if (typeof raw !== 'string') return undefined;
  const code = raw.trim().toUpperCase();
  return Object.hasOwn(PROMOS, code) ? code : undefined;
}

/** Subtotal, promo discount, delivery fee (free over J$15,000 or with FREESHIP, never for pickup) and total. */
export function priceLines(lines: PriceLine[], promoCode: string | undefined, deliveryId: DeliveryId): Totals {
  const subtotal = lines.reduce((a, l) => a + l.price * l.qty, 0);
  const promo = promoCode ? PROMOS[promoCode] : undefined;
  const discount = promo?.pct ? Math.round((subtotal * promo.pct) / 100) : 0;
  const option = DELIVERY.find((d) => d.id === deliveryId) ?? DELIVERY[0];
  const free = promo?.freeShip || subtotal - discount >= FREE_SHIP_OVER;
  const delivery = option.fee && !free ? option.fee : 0;
  const savings = lines.reduce((a, l) => a + (l.was ? (l.was - l.price) * l.qty : 0), 0);
  return {
    subtotal,
    discount,
    delivery,
    total: subtotal - discount + delivery,
    count: lines.reduce((a, l) => a + l.qty, 0),
    toFree: Math.max(0, FREE_SHIP_OVER - (subtotal - discount)),
    savings,
  };
}
