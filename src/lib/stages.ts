// The steps an order moves through, shared by the app and the shop's server.
// Delivery: placed → packed → out for delivery → delivered. Pick up in store: placed → packed → ready → collected.
import type { DeliveryId } from './data';

export const STAGES = [
  { key: 'placed', label: 'Order placed', icon: 'receipt-outline' },
  { key: 'packed', label: 'Packed', icon: 'cube-outline' },
  { key: 'out', label: 'Out for delivery', icon: 'bicycle-outline' },
  { key: 'delivered', label: 'Delivered', icon: 'home-outline' },
] as const;
export const PICKUP_STAGES = [
  { key: 'placed', label: 'Order placed', icon: 'receipt-outline' },
  { key: 'packed', label: 'Being packed', icon: 'cube-outline' },
  { key: 'ready', label: 'Ready to collect', icon: 'storefront-outline' },
  { key: 'collected', label: 'Collected', icon: 'checkmark-done-outline' },
] as const;

export type StageKey = (typeof STAGES)[number]['key'] | (typeof PICKUP_STAGES)[number]['key'];
/** Every status a server order can have: a stage, waiting for its PayPal payment, or cancelled. */
export type OrderStatus = StageKey | 'awaiting_payment' | 'cancelled';
export const ORDER_STATUSES: readonly OrderStatus[] = [
  'awaiting_payment',
  'placed',
  'packed',
  'out',
  'delivered',
  'ready',
  'collected',
  'cancelled',
];

export const stagesForDelivery = (deliveryId: DeliveryId) => (deliveryId === 'pickup' ? PICKUP_STAGES : STAGES);

/** Where a status sits in its order's stages (-1 when it isn't a stage, e.g. cancelled). */
export function stageIndex(deliveryId: DeliveryId, status: OrderStatus) {
  return stagesForDelivery(deliveryId).findIndex((s) => s.key === status);
}

/** The step after `status`, or null at the end (or when the order isn't moving). */
export function nextStage(deliveryId: DeliveryId, status: OrderStatus): StageKey | null {
  const stages = stagesForDelivery(deliveryId);
  const i = stageIndex(deliveryId, status);
  return i >= 0 && i < stages.length - 1 ? stages[i + 1].key : null;
}

/** An order can be cancelled until it leaves the shop: while it waits for payment, is placed or being packed. */
export function canCancelStatus(deliveryId: DeliveryId, status: OrderStatus) {
  return status === 'awaiting_payment' || (stageIndex(deliveryId, status) >= 0 && stageIndex(deliveryId, status) < 2);
}

/** True once an order has reached its last stage. */
export function isFinalStatus(deliveryId: DeliveryId, status: OrderStatus) {
  const stages = stagesForDelivery(deliveryId);
  return stages[stages.length - 1].key === status;
}

/** The label a buyer sees for a status. */
export function statusLabel(deliveryId: DeliveryId, status: OrderStatus) {
  if (status === 'awaiting_payment') return 'Waiting for PayPal payment';
  if (status === 'cancelled') return 'Cancelled';
  return stagesForDelivery(deliveryId).find((s) => s.key === status)?.label ?? status;
}

/** How long the server's demo courier waits before moving an untouched order on by one stage. */
export const SERVER_STAGE_SECONDS = 120;
