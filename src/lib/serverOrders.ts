// Turns the shop server's orders into the app's Order shape, so every screen shows both kinds.
import type { ApiOrder } from './apiTypes';
import type { Address, Order } from './types';

const NO_ADDRESS: Address = { name: '', phone: '', line1: '', area: '', parish: '' };

export function fromApiOrder(o: ApiOrder): Order {
  return {
    id: `s${o.id}`,
    number: o.number,
    lines: o.lines.map((l, i) => ({ ...l, key: `${o.id}-${i}` })),
    subtotal: o.subtotal,
    discount: o.discount,
    delivery: o.delivery,
    total: o.total,
    deliveryId: o.deliveryId,
    address: o.address ?? NO_ADDRESS,
    method: o.method,
    ...(o.paypalOrderId && o.usd
      ? { paypal: { orderId: o.paypalOrderId, usd: o.usd, checked: o.payment === 'paid' } }
      : {}),
    promo: o.promo,
    placedAt: Date.parse(o.placedAt ?? o.createdAt),
    stageSeconds: 0,
    cancelled: o.status === 'cancelled',
    noteIds: [],
    server: {
      status: o.status,
      payment: o.payment,
      events: o.events,
      autoAdvance: o.autoAdvance,
      ...(o.paymentRef ? { paymentRef: o.paymentRef } : {}),
      ...(o.usd ? { usd: o.usd } : {}),
    },
  };
}

/** The server's id for an app order id ("s42" → "42"), or null for an order kept on the phone. */
export const serverId = (appId: string) => (/^s\d+$/.test(appId) ? appId.slice(1) : null);
