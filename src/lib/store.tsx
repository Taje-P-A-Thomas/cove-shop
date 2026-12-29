import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { byId, PROMOS, type DeliveryId } from './data';
import { cancelNotes, scheduleOrderNotes } from './notify';
import { paypalUsed, stagesFor } from './orderView';
import { priceLines } from './pricing';
import type { Address, CartLine, Order, PaypalPayment } from './types';

export type { Address, CartLine, Order, OrderLine, PaypalPayment } from './types';
export { paymentLabel, paypalUsed, PICKUP_STAGES, STAGES, stageOf, stagesFor } from './orderView';

const KEY = 'cove:v1';
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const lineKey = (id: string, color?: string, size?: string) => [id, color || '', size || ''].join('|');

const DEMO_ADDRESS: Address = {
  name: 'Alex Morgan',
  phone: '876-555-0142',
  line1: '12 Palm Avenue',
  area: 'Mona',
  parish: 'St. Andrew',
};

type Saved = {
  cart: CartLine[];
  wishlist: string[];
  orders: Order[];
  address: Address;
  promo?: string;
  recent: string[];
};

function seed(): Saved {
  const old: Order = {
    id: 'o-seed',
    number: 'CV-10482',
    placedAt: Date.now() - 9 * 86400000,
    stageSeconds: 3600,
    deliveryId: 'standard',
    method: 'visa',
    noteIds: [],
    lines: [
      { key: lineKey('cocoa-butter'), productId: 'cocoa-butter', qty: 2, name: 'Raw Cocoa Body Butter', price: 2600 },
      {
        key: lineKey('shades', 'Tortoise'),
        productId: 'shades',
        color: 'Tortoise',
        qty: 1,
        name: 'Negril Polarised Sunglasses',
        price: 5400,
      },
    ],
    subtotal: 10600,
    discount: 0,
    delivery: 800,
    total: 11400,
    address: DEMO_ADDRESS,
  };
  return {
    cart: [{ key: lineKey('runner', 'Sky', '10'), productId: 'runner', color: 'Sky', size: '10', qty: 1 }],
    wishlist: ['hammock', 'watch'],
    orders: [old],
    address: DEMO_ADDRESS,
    recent: [],
  };
}

/** The bag's totals at the catalogue's prices (the shop's server re-prices it at checkout). */
export function priceCart(cart: CartLine[], promoCode: string | undefined, deliveryId: DeliveryId) {
  const lines = cart.map((l) => {
    const p = byId(l.productId);
    return { price: p?.price ?? 0, was: p?.was, qty: l.qty };
  });
  return priceLines(lines, promoCode, deliveryId);
}

type Store = {
  ready: boolean;
  cart: CartLine[];
  wishlist: string[];
  orders: Order[];
  address: Address;
  promo?: string;
  recent: string[];
  toast: string;
  now: number;
  add: (productId: string, opts: { color?: string; size?: string; qty?: number }) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  toggleWish: (productId: string) => void;
  applyPromo: (code: string) => string | null;
  clearPromo: () => void;
  setAddress: (a: Address) => void;
  viewed: (productId: string) => void;
  placeOrder: (deliveryId: DeliveryId, method: Order['method'], paypal?: PaypalPayment) => Promise<Order>;
  cancelOrder: (id: string) => Promise<void>;
  /** Empties the bag and its promo code (after the shop's server has taken the order). */
  clearBag: () => void;
  reorder: (id: string) => void;
  reset: () => Promise<void>;
  say: (t: string) => void;
};

const Ctx = createContext<Store | null>(null);

export function ShopProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [saved, setSaved] = useState<Saved>(seed);
  const [toast, setToast] = useState('');
  const [now, setNow] = useState(Date.now());
  const ref = useRef(saved);
  ref.current = saved;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((raw) => {
      if (raw) {
        try {
          setSaved(JSON.parse(raw));
        } catch {
          /* keep seed */
        }
      }
      setReady(true);
    });
  }, []);
  useEffect(() => {
    if (ready) AsyncStorage.setItem(KEY, JSON.stringify(saved)).catch(() => {});
  }, [saved, ready]);
  // a clock so tracking screens move on their own
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const say = useCallback((t: string) => {
    setToast(t);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(''), 2400);
  }, []);

  const add = useCallback(
    (productId: string, { color, size, qty = 1 }: { color?: string; size?: string; qty?: number }) => {
      const p = byId(productId);
      if (!p || p.stock < 1) return;
      const key = lineKey(productId, color, size);
      setSaved((cur) => {
        const existing = cur.cart.find((l) => l.key === key);
        const cart = existing
          ? cur.cart.map((l) => (l.key === key ? { ...l, qty: Math.min(p.stock, l.qty + qty) } : l))
          : [...cur.cart, { key, productId, color, size, qty: Math.min(p.stock, qty) }];
        return { ...cur, cart };
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      say(`Added to bag: ${p.name}`);
    },
    [say],
  );

  const setQty = useCallback((key: string, qty: number) => {
    setSaved((cur) => ({
      ...cur,
      cart: cur.cart.map((l) => {
        if (l.key !== key) return l;
        const max = byId(l.productId)?.stock || 1;
        return { ...l, qty: Math.max(1, Math.min(max, qty)) };
      }),
    }));
    Haptics.selectionAsync().catch(() => {});
  }, []);
  const remove = useCallback(
    (key: string) => setSaved((cur) => ({ ...cur, cart: cur.cart.filter((l) => l.key !== key) })),
    [],
  );
  const toggleWish = useCallback((productId: string) => {
    Haptics.selectionAsync().catch(() => {});
    setSaved((cur) => ({
      ...cur,
      wishlist: cur.wishlist.includes(productId)
        ? cur.wishlist.filter((x) => x !== productId)
        : [productId, ...cur.wishlist],
    }));
  }, []);
  const applyPromo = useCallback(
    (code: string) => {
      const c = code.trim().toUpperCase();
      if (!PROMOS[c]) return "That code isn't valid. Try COVE10 or FREESHIP.";
      setSaved((cur) => ({ ...cur, promo: c }));
      say(`${c} applied: ${PROMOS[c].label}`);
      return null;
    },
    [say],
  );
  const clearPromo = useCallback(() => setSaved((cur) => ({ ...cur, promo: undefined })), []);
  const setAddress = useCallback((a: Address) => setSaved((cur) => ({ ...cur, address: a })), []);
  const viewed = useCallback(
    (id: string) =>
      setSaved((cur) =>
        cur.recent[0] === id ? cur : { ...cur, recent: [id, ...cur.recent.filter((x) => x !== id)].slice(0, 8) },
      ),
    [],
  );

  const placeOrder = useCallback(async (deliveryId: DeliveryId, method: Order['method'], paypal?: PaypalPayment) => {
    const s = ref.current;
    if (!s.cart.length) throw new Error('Your bag is empty');
    if (paypal && paypalUsed(s.orders, paypal.orderId)) throw new Error('That PayPal payment was already used.');
    const p = priceCart(s.cart, s.promo, deliveryId);
    const order: Order = {
      id: 'o-' + uid(),
      number: 'CV-' + String(10500 + Math.floor(Math.random() * 89000)),
      lines: s.cart.map((l) => ({ ...l, name: byId(l.productId)!.name, price: byId(l.productId)!.price })),
      subtotal: p.subtotal,
      discount: p.discount,
      delivery: p.delivery,
      total: p.total,
      deliveryId,
      address: s.address,
      method,
      ...(paypal ? { paypal } : {}),
      promo: s.promo,
      placedAt: Date.now(),
      stageSeconds: 40,
      noteIds: [],
    };
    order.noteIds = await scheduleOrderNotes(
      order.number,
      stagesFor(order).map((st) => st.label),
      order.stageSeconds,
    );
    setSaved((cur) => ({ ...cur, cart: [], promo: undefined, orders: [order, ...cur.orders] }));
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    return order;
  }, []);

  const cancelOrder = useCallback(
    async (id: string) => {
      const o = ref.current.orders.find((x) => x.id === id);
      if (!o) return;
      await cancelNotes(o.noteIds);
      setSaved((cur) => ({
        ...cur,
        orders: cur.orders.map((x) => (x.id === id ? { ...x, cancelled: true, noteIds: [] } : x)),
      }));
      say(
        o.method === 'cod'
          ? 'Order cancelled'
          : o.method === 'paypal'
            ? 'Order cancelled. It was a PayPal sandbox test, so no real money moved.'
            : `Order cancelled. ${'J$' + o.total.toLocaleString()} refunded to your demo card.`,
      );
    },
    [say],
  );

  const clearBag = useCallback(() => setSaved((cur) => ({ ...cur, cart: [], promo: undefined })), []);

  const reorder = useCallback(
    (id: string) => {
      const o = ref.current.orders.find((x) => x.id === id);
      if (!o) return;
      o.lines.forEach((l) => add(l.productId, { color: l.color, size: l.size, qty: l.qty }));
    },
    [add],
  );

  const reset = useCallback(async () => {
    await Promise.all(ref.current.orders.map((o) => cancelNotes(o.noteIds)));
    setSaved(seed());
    say('Demo data reset');
  }, [say]);

  const value = useMemo<Store>(
    () => ({
      ready,
      ...saved,
      toast,
      now,
      add,
      setQty,
      remove,
      toggleWish,
      applyPromo,
      clearPromo,
      setAddress,
      viewed,
      placeOrder,
      cancelOrder,
      clearBag,
      reorder,
      reset,
      say,
    }),
    [
      ready,
      saved,
      toast,
      now,
      add,
      setQty,
      remove,
      toggleWish,
      applyPromo,
      clearPromo,
      setAddress,
      viewed,
      placeOrder,
      cancelOrder,
      clearBag,
      reorder,
      reset,
      say,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useShop() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useShop outside provider');
  return v;
}
