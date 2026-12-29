// Talks to the shop's server (the Vercel functions in api/). On the web it is the same site; on a
// phone it is the web preview's address. Anything that means "no server right now" (no network,
// a timeout, a 503 with no database, or a page that isn't the API) comes back as an offline error,
// and the app carries on saving on the phone.
import { Platform } from 'react-native';
import type { ApiAdmin, ApiOrder, ApiProduct, ApiQuote, ApiSession, ApiUser } from './apiTypes';
import { WEB_PREVIEW_URL } from './paypal';

export const API_BASE = Platform.OS === 'web' ? '' : WEB_PREVIEW_URL;
const TIMEOUT_MS = 10_000;

export class ApiFailure extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = 'ApiFailure';
  }
  /** True when the server couldn't be reached or has no database: the app should use its on-phone mode. */
  get offline() {
    return this.status === 0 || this.status === 503 || this.code === 'offline';
  }
}

const OFFLINE = "Offline: the shop's server can't be reached, so this is saved on this phone.";

type Options = { method?: 'GET' | 'POST'; body?: unknown; token?: string | null; fetchImpl?: typeof fetch };

/** One request to the shop's server. Resolves with the JSON body, or throws an ApiFailure. */
export async function request<T>(path: string, { method = 'GET', body, token, fetchImpl = fetch }: Options = {}) {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (token) headers.authorization = `Bearer ${token}`;
  let res: Response;
  try {
    res = await fetchImpl(`${API_BASE}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(TIMEOUT_MS) : undefined,
    });
  } catch {
    throw new ApiFailure(OFFLINE, 0, 'offline');
  }
  const data = (await res.json().catch(() => null)) as ({ ok?: boolean; error?: string; code?: string } & T) | null;
  if (!data || typeof data !== 'object') throw new ApiFailure(OFFLINE, 0, 'offline');
  if (!res.ok || data.ok === false) {
    const message = res.status === 503 ? OFFLINE : data.error || `The shop's server said no (${res.status}).`;
    throw new ApiFailure(message, res.status, data.code);
  }
  return data as T;
}

/** A plain message for any failure, for showing on screen. */
export const failureText = (e: unknown) =>
  e instanceof ApiFailure ? e.message : e instanceof Error ? e.message : 'Something went wrong. Try again.';

export type BagLine = { productId: string; color?: string; size?: string; qty: number };
export type NewOrder = {
  lines: BagLine[];
  promo?: string;
  deliveryId: string;
  method: string;
  address?: object;
  expectedTotal?: number;
};

export const shopApi = {
  products: () => request<{ products: ApiProduct[] }>('/api/products'),
  me: (token: string) => request<{ user: ApiUser }>('/api/auth', { token }),
  signIn: (email: string, password: string) =>
    request<ApiSession>('/api/auth', { method: 'POST', body: { action: 'signin', email, password } }),
  signUp: (name: string, email: string, password: string) =>
    request<ApiSession>('/api/auth', { method: 'POST', body: { action: 'signup', name, email, password } }),
  demo: () => request<ApiSession>('/api/auth', { method: 'POST', body: { action: 'demo' } }),
  signOut: (token: string) => request<object>('/api/auth', { method: 'POST', token, body: { action: 'signout' } }),
  quote: (body: { lines: BagLine[]; promo?: string; deliveryId: string }) =>
    request<{ quote: ApiQuote }>('/api/quote', { method: 'POST', body }),
  orders: (token: string, before?: string) =>
    request<{ orders: ApiOrder[]; more: boolean }>(
      `/api/orders${before ? `?before=${encodeURIComponent(before)}` : ''}`,
      {
        token,
      },
    ),
  order: (token: string, id: string) =>
    request<{ order: ApiOrder }>(`/api/orders?id=${encodeURIComponent(id)}`, { token }),
  place: (token: string, body: NewOrder) =>
    request<{ order: ApiOrder }>('/api/orders', { method: 'POST', token, body }),
  cancel: (token: string, id: string) =>
    request<{ order: ApiOrder }>('/api/orders', { method: 'POST', token, body: { action: 'cancel', id } }),
  pay: (token: string, id: string, paypalOrderId: string) =>
    request<{ order: ApiOrder }>('/api/orders', { method: 'POST', token, body: { action: 'pay', id, paypalOrderId } }),
  admin: (token: string) => request<ApiAdmin>('/api/admin', { token }),
  setStatus: (token: string, id: string, status: string) =>
    request<{ order: ApiOrder }>('/api/admin', { method: 'POST', token, body: { action: 'status', id, status } }),
  restock: (token: string, productId: string, qty: number) =>
    request<{ product: { id: string; name: string; stock: number } }>('/api/admin', {
      method: 'POST',
      token,
      body: { action: 'restock', productId, qty },
    }),
};
