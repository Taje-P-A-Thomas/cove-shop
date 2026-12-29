// The bag priced by the shop's server, kept up to date as the bag, promo or delivery option change.
// Null until the server answers (or while it's offline): screens then show the on-phone totals.
import { useEffect, useState } from 'react';
import { ApiFailure, shopApi, type BagLine } from './api';
import type { ApiQuote } from './apiTypes';
import type { DeliveryId } from './data';
import type { CartLine } from './types';

export const bagLines = (cart: CartLine[]): BagLine[] =>
  cart.map(({ productId, color, size, qty }) => ({ productId, color, size, qty }));

export function useServerQuote(cart: CartLine[], promo: string | undefined, deliveryId: DeliveryId, enabled: boolean) {
  // Each answer is kept with the bag it priced, so an answer for an older bag is never shown.
  const [answer, setAnswer] = useState<{ key: string; quote: ApiQuote | null; problem: string } | null>(null);
  const key = JSON.stringify([bagLines(cart), promo ?? '', deliveryId]);

  useEffect(() => {
    if (!enabled || !cart.length) return;
    let alive = true;
    const t = setTimeout(() => {
      shopApi
        .quote({ lines: bagLines(cart), promo, deliveryId })
        .then(({ quote }) => {
          if (alive) setAnswer({ key, quote, problem: '' });
        })
        .catch((e) => {
          if (alive) setAnswer({ key, quote: null, problem: e instanceof ApiFailure && !e.offline ? e.message : '' });
        });
    }, 250);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [key, enabled]); // eslint-disable-line react-hooks/exhaustive-deps

  const current = enabled && cart.length && answer?.key === key ? answer : null;
  return { quote: current?.quote ?? null, problem: current?.problem ?? '' };
}
