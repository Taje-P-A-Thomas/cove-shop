// The shapes the shop's server sends and the app reads. Shared by both sides so they can't drift.
import type { DeliveryId } from './data';
import type { OrderStatus } from './stages';
import type { AddressInput } from './validation';

export type Role = 'customer' | 'owner' | 'demo';
export type ApiUser = { id: string; email: string; name: string; role: Role };
export type ApiSession = { token: string; expiresAt: string; user: ApiUser };

export type PayMethod = 'visa' | 'mc' | 'cod' | 'paypal';
/**
 * awaiting: a PayPal order not paid yet. paid: PayPal confirmed it to the server. unchecked: PayPal
 * test payment the server couldn't check (no secret set or PayPal unreachable). demo: demo card.
 * on_delivery: cash on delivery or at pickup. refunded: cancelled after paying (sandbox or demo money).
 */
export type PaymentStatus = 'awaiting' | 'paid' | 'unchecked' | 'demo' | 'on_delivery' | 'refunded';

export type ApiProduct = { id: string; price: number; was: number | null; stock: number };
export type ApiLowStock = { id: string; name: string; stock: number };

export type ApiOrderLine = {
  productId: string;
  name: string;
  color?: string;
  size?: string;
  qty: number;
  price: number;
};
export type ApiOrderEvent = { status: OrderStatus; at: string; note?: string };
export type ApiOrder = {
  id: string;
  number: string;
  status: OrderStatus;
  deliveryId: DeliveryId;
  method: PayMethod;
  payment: PaymentStatus;
  /** PayPal only: the reference and US-dollar amount the PayPal payment must carry. */
  paymentRef?: string;
  usd?: number;
  paypalOrderId?: string;
  lines: ApiOrderLine[];
  subtotal: number;
  discount: number;
  delivery: number;
  total: number;
  promo?: string;
  address: AddressInput | null;
  createdAt: string;
  placedAt: string | null;
  events: ApiOrderEvent[];
  /** False once the shop has moved the order by hand (the demo courier then leaves it alone). */
  autoAdvance: boolean;
  /** Owner view only: who ordered. */
  customer?: { name: string; email: string };
};

export type ApiQuote = {
  subtotal: number;
  discount: number;
  delivery: number;
  total: number;
  count: number;
  toFree: number;
  savings: number;
  promo: string | null;
  usd: number;
  /** Lines the shop can't fill as asked (sold out, fewer left, no longer sold). */
  problems: { productId: string; message: string }[];
};

export type ApiAdmin = {
  /** all: the owner sees every order. demo: the demo account sees and moves its own orders only. */
  scope: 'all' | 'demo';
  counts: Partial<Record<OrderStatus, number>>;
  queue: ApiOrder[];
  lowStock: ApiLowStock[];
};

export type ApiError = { ok: false; error: string; code?: string };
