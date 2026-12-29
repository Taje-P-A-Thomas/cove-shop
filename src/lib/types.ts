// The app's own shapes for the bag and orders. Orders kept on the shop's server carry a `server`
// part with their real status and history; orders saved on the phone (offline or signed out) don't.
import type { ApiOrderEvent, PaymentStatus, PayMethod } from './apiTypes';
import type { DeliveryId } from './data';
import type { OrderStatus } from './stages';

export type CartLine = { key: string; productId: string; color?: string; size?: string; qty: number };
export type Address = { name: string; phone: string; line1: string; area: string; parish: string };
export type OrderLine = CartLine & { name: string; price: number };
export type PaypalPayment = { orderId: string; usd: number; checked: boolean };

export type ServerPart = {
  status: OrderStatus;
  payment: PaymentStatus;
  events: ApiOrderEvent[];
  autoAdvance: boolean;
  paymentRef?: string;
  usd?: number;
};

export type Order = {
  id: string;
  number: string;
  lines: OrderLine[];
  subtotal: number;
  discount: number;
  delivery: number;
  total: number;
  deliveryId: DeliveryId;
  address: Address;
  method: PayMethod;
  /** Set when paid with PayPal (test sandbox). checked: PayPal confirmed it to the server. */
  paypal?: PaypalPayment;
  promo?: string;
  placedAt: number;
  stageSeconds: number; // on-phone orders: how long each tracking stage lasts
  cancelled?: boolean;
  noteIds: string[];
  /** Orders kept on the shop's server (signed in). */
  server?: ServerPart;
};
