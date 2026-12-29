// The signed-in side of the app: the account and its session, the live catalogue, and the orders
// kept on the shop's server. When the server can't be reached the app keeps working in its
// on-phone mode (see store.tsx) and `server` reads 'offline'.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ApiFailure, failureText, shopApi, type NewOrder } from './api';
import type { ApiOrder, ApiUser } from './apiTypes';
import { applyLiveCatalogue } from './data';
import { isActive, statusText } from './orderView';
import { fromApiOrder, serverId } from './serverOrders';
import { useShop } from './store';
import type { Order } from './types';

const SESSION_KEY = 'cove:session';
const POLL_MS = 15_000;
const CATALOGUE_MS = 120_000;

type Session = { token: string; user: ApiUser };
export type ServerState = 'checking' | 'online' | 'offline';

type Account = {
  ready: boolean;
  user: ApiUser | null;
  server: ServerState;
  /** Orders kept on the shop's server, newest first. */
  orders: Order[];
  ordersLoading: boolean;
  ordersError: string;
  moreOrders: boolean;
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (name: string, email: string, password: string) => Promise<string | null>;
  tryDemo: () => Promise<string | null>;
  signOut: () => Promise<void>;
  refreshOrders: () => Promise<void>;
  loadMoreOrders: () => Promise<void>;
  refreshCatalogue: () => Promise<void>;
  /** Places the order on the server (throws ApiFailure; `offline` means use the on-phone mode). */
  placeOrder: (order: NewOrder) => Promise<Order>;
  payOrder: (appId: string, paypalOrderId: string) => Promise<Order>;
  cancelOrder: (appId: string) => Promise<Order>;
  /** The signed-in session's token, for screens that call the server directly (owner view). */
  token: string | null;
};

const Ctx = createContext<Account | null>(null);

export function AccountProvider({ children }: { children: ReactNode }) {
  const { say } = useShop();
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [server, setServer] = useState<ServerState>('checking');
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState('');
  const [moreOrders, setMoreOrders] = useState(false);
  const token = session?.token ?? null;
  const tokenRef = useRef(token);
  useEffect(() => {
    tokenRef.current = token;
  }, [token]);

  const noteFailure = useCallback((e: unknown) => {
    if (e instanceof ApiFailure && e.offline) setServer('offline');
    if (e instanceof ApiFailure && e.status === 401 && tokenRef.current) {
      setSession(null);
      setOrders([]);
      AsyncStorage.removeItem(SESSION_KEY).catch(() => {});
    }
  }, []);

  const keep = useCallback(async (s: Session | null) => {
    setSession(s);
    if (s) await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(s)).catch(() => {});
    else await AsyncStorage.removeItem(SESSION_KEY).catch(() => {});
  }, []);

  const refreshCatalogue = useCallback(async () => {
    try {
      applyLiveCatalogue((await shopApi.products()).products);
      setServer('online');
    } catch (e) {
      noteFailure(e);
    }
  }, [noteFailure]);

  // Merges fresh server orders in, telling the buyer when one of theirs moves on.
  const merge = useCallback(
    (fresh: ApiOrder[], replace: boolean) => {
      setOrders((cur) => {
        const next = fresh.map(fromApiOrder);
        for (const o of next) {
          const old = cur.find((x) => x.id === o.id);
          if (old?.server && o.server && old.server.status !== o.server.status)
            say(`Order ${o.number}: ${statusText(o)}`);
        }
        const rest = replace ? [] : cur.filter((x) => !next.some((n) => n.id === x.id));
        return [...next, ...rest].sort((a, b) => Number(serverId(b.id)) - Number(serverId(a.id)));
      });
    },
    [say],
  );

  const refreshOrders = useCallback(async () => {
    const t = tokenRef.current;
    if (!t) return;
    setOrdersLoading(true);
    try {
      const page = await shopApi.orders(t);
      merge(page.orders, true);
      setMoreOrders(page.more);
      setOrdersError('');
      setServer('online');
    } catch (e) {
      noteFailure(e);
      setOrdersError(failureText(e));
    } finally {
      setOrdersLoading(false);
    }
  }, [merge, noteFailure]);

  const loadMoreOrders = useCallback(async () => {
    const t = tokenRef.current;
    const last = orders.at(-1);
    if (!t || !last || !moreOrders) return;
    try {
      const page = await shopApi.orders(t, serverId(last.id) ?? undefined);
      merge(page.orders, false);
      setMoreOrders(page.more);
    } catch (e) {
      noteFailure(e);
      setOrdersError(failureText(e));
    }
  }, [orders, moreOrders, merge, noteFailure]);

  // Start: saved session, live catalogue, then the account's orders.
  useEffect(() => {
    (async () => {
      const raw = await AsyncStorage.getItem(SESSION_KEY).catch(() => null);
      let saved: Session | null = null;
      try {
        saved = raw ? (JSON.parse(raw) as Session) : null;
      } catch {
        saved = null;
      }
      setSession(saved);
      tokenRef.current = saved?.token ?? null;
      setReady(true);
      await refreshCatalogue();
      if (saved) {
        try {
          const { user } = await shopApi.me(saved.token);
          await keep({ token: saved.token, user });
        } catch (e) {
          noteFailure(e);
        }
        await refreshOrders();
      }
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const t = setInterval(refreshCatalogue, CATALOGUE_MS);
    return () => clearInterval(t);
  }, [refreshCatalogue]);

  // While an order is on its way, check on it every few seconds.
  const hasActive = orders.some((o) => isActive(o));
  useEffect(() => {
    if (!token || !hasActive) return;
    const t = setInterval(refreshOrders, POLL_MS);
    return () => clearInterval(t);
  }, [token, hasActive, refreshOrders]);

  const start = useCallback(
    async (attempt: Promise<{ token: string; user: ApiUser }>) => {
      try {
        const s = await attempt;
        tokenRef.current = s.token;
        await keep({ token: s.token, user: s.user });
        setServer('online');
        say(`Signed in as ${s.user.name}`);
        await refreshOrders();
        return null;
      } catch (e) {
        noteFailure(e);
        return failureText(e);
      }
    },
    [keep, noteFailure, refreshOrders, say],
  );

  const signOut = useCallback(async () => {
    const t = tokenRef.current;
    tokenRef.current = null;
    await keep(null);
    setOrders([]);
    setMoreOrders(false);
    if (t) await shopApi.signOut(t).catch(() => {});
    say('Signed out. Orders on this phone stay here.');
  }, [keep, say]);

  const withToken = useCallback(() => {
    const t = tokenRef.current;
    if (!t) throw new ApiFailure('Sign in first.', 401, 'signed_out');
    return t;
  }, []);

  const placeOrder = useCallback(
    async (body: NewOrder) => {
      try {
        const { order } = await shopApi.place(withToken(), body);
        merge([order], false);
        refreshCatalogue();
        return fromApiOrder(order);
      } catch (e) {
        noteFailure(e);
        if (e instanceof ApiFailure && e.code === 'stock') refreshCatalogue();
        throw e;
      }
    },
    [merge, noteFailure, refreshCatalogue, withToken],
  );

  const act = useCallback(
    async (call: (t: string, id: string) => Promise<{ order: ApiOrder }>, appId: string) => {
      const id = serverId(appId);
      if (!id) throw new ApiFailure('This order is saved on this phone, not in your account.', 400);
      try {
        const { order } = await call(withToken(), id);
        merge([order], false);
        return fromApiOrder(order);
      } catch (e) {
        noteFailure(e);
        throw e;
      }
    },
    [merge, noteFailure, withToken],
  );
  const payOrder = useCallback(
    (appId: string, paypalOrderId: string) => act((t, id) => shopApi.pay(t, id, paypalOrderId), appId),
    [act],
  );
  const cancelOrder = useCallback(
    async (appId: string) => {
      const o = await act(shopApi.cancel, appId);
      refreshCatalogue();
      return o;
    },
    [act, refreshCatalogue],
  );

  const value = useMemo<Account>(
    () => ({
      ready,
      user: session?.user ?? null,
      server,
      orders,
      ordersLoading,
      ordersError,
      moreOrders,
      signIn: (email, password) => start(shopApi.signIn(email, password)),
      signUp: (name, email, password) => start(shopApi.signUp(name, email, password)),
      tryDemo: () => start(shopApi.demo()),
      signOut,
      refreshOrders,
      loadMoreOrders,
      refreshCatalogue,
      placeOrder,
      payOrder,
      cancelOrder,
      token,
    }),
    [
      ready,
      session,
      server,
      orders,
      ordersLoading,
      ordersError,
      moreOrders,
      start,
      signOut,
      refreshOrders,
      loadMoreOrders,
      refreshCatalogue,
      placeOrder,
      payOrder,
      cancelOrder,
      token,
    ],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAccount() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAccount outside AccountProvider');
  return v;
}

/** Every order the buyer has: the account's (when signed in) and the ones saved on this phone. */
export function useAllOrders() {
  const { orders: device } = useShop();
  const { orders: server } = useAccount();
  return useMemo(() => [...server, ...device].sort((a, b) => b.placedAt - a.placedAt), [server, device]);
}
