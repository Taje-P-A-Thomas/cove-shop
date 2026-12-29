// Vercel function: POST /api/quote  { lines: [{ productId, color?, size?, qty }], promo?, deliveryId }
// Prices a bag at the shop's own prices: subtotal, promo, delivery fee, total, PayPal US$ amount,
// and any lines the stock room can't fill. No sign-in needed.
import { parseCart, quote } from '../server/checkout';
import { json, preflight, readBody, route } from '../server/http';

export const OPTIONS = preflight;

export const POST = route(async (request) =>
  json({ ok: true, quote: await quote(parseCart(await readBody(request))) }),
);
