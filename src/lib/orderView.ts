// How an order reads on screen, for orders on the phone and orders on the shop's server alike.
// On-phone orders move one stage every `stageSeconds`; server orders show the status the shop holds.
import { canCancelStatus, PICKUP_STAGES, STAGES, stageIndex, statusLabel } from './stages';
import type { Order } from './types';

export { PICKUP_STAGES, STAGES };

export const stagesFor = (o: Pick<Order, 'deliveryId'>) => (o.deliveryId === 'pickup' ? PICKUP_STAGES : STAGES);

type Timed = Pick<Order, 'deliveryId' | 'placedAt' | 'stageSeconds' | 'cancelled' | 'server'>;

/** Which stage an order is on now (-1 once cancelled). A PayPal order still waiting to be paid sits at 0. */
export function stageOf(o: Timed, now = Date.now()) {
  if (o.cancelled) return -1;
  if (o.server) return o.server.status === 'awaiting_payment' ? 0 : stageIndex(o.deliveryId, o.server.status);
  const n = stagesFor(o).length;
  return Math.min(n - 1, Math.floor((now - o.placedAt) / (o.stageSeconds * 1000)));
}

export const isAwaitingPayment = (o: Pick<Order, 'server'>) => o.server?.status === 'awaiting_payment';

/** The order's status in words. */
export function statusText(o: Timed, now = Date.now()) {
  if (o.cancelled) return 'Cancelled';
  if (o.server) return statusLabel(o.deliveryId, o.server.status);
  return stagesFor(o)[stageOf(o, now)].label;
}

/** When the order reached stage `k`, or null if it hasn't (or the time isn't known). */
export function stageTime(o: Timed, k: number, now = Date.now()) {
  const key = stagesFor(o)[k]?.key;
  if (o.server) {
    const e = [...o.server.events].reverse().find((ev) => ev.status === key);
    return e ? new Date(e.at) : null;
  }
  return k <= stageOf(o, now) ? new Date(o.placedAt + k * o.stageSeconds * 1000) : null;
}

/** Still in the shop (placed or being packed), so it can be cancelled. */
export function canCancel(o: Timed, now = Date.now()) {
  if (o.cancelled) return false;
  if (o.server) return canCancelStatus(o.deliveryId, o.server.status);
  return stageOf(o, now) < 2;
}

/** Still on its way: not cancelled and not at its last stage. */
export const isActive = (o: Timed, now = Date.now()) => !o.cancelled && stageOf(o, now) < stagesFor(o).length - 1;

/** How an order was paid, in words. */
export function paymentLabel(o: Pick<Order, 'method' | 'paypal' | 'server'>) {
  if (o.method === 'cod') return 'Cash on delivery';
  if (o.method === 'paypal') {
    const payment = o.server?.payment;
    if (payment === 'awaiting') return 'PayPal sandbox (waiting for payment)';
    if (payment === 'refunded') return 'PayPal sandbox (test, refunded)';
    const checked = payment ? payment === 'paid' : o.paypal?.checked;
    return checked ? 'PayPal sandbox (test, checked)' : 'PayPal sandbox (test, not server-checked)';
  }
  const card = o.method === 'visa' ? 'Visa 4242 (demo)' : 'Mastercard 5454 (demo)';
  return o.server?.payment === 'refunded' ? `${card}, refunded` : card;
}

/** Each PayPal order id pays for one order only. */
export const paypalUsed = (orders: Order[], orderId: string) => orders.some((o) => o.paypal?.orderId === orderId);
