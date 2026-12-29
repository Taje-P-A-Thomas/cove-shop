// Vercel function: /api/orders (signed in)
// GET                       this account's orders, newest first (?before=<id> for the next page)
// GET  ?id=<id>             one order with its status timeline
// POST { lines, promo?, deliveryId, method, address?, expectedTotal? }   place an order
// POST { action: 'cancel', id }                                         cancel while it's still in the shop
// POST { action: 'pay', id, paypalOrderId }                             check a PayPal sandbox payment
import { requireUser } from '../server/auth';
import { parseOrder, payOrder, placeOrder } from '../server/checkout';
import { db } from '../server/db';
import { json, preflight, readBody, route } from '../server/http';
import { cancelOrder, listOrders, readOrder } from '../server/orders';
import { hit, ORDER_LIMIT } from '../server/rateLimit';

export const OPTIONS = preflight;

export const GET = route(async (request) => {
  const user = await requireUser(request);
  const params = new URL(request.url).searchParams;
  const id = params.get('id');
  if (id) return json({ ok: true, order: await readOrder(user, id) });
  return json({ ok: true, ...(await listOrders(user, params.get('before'))) });
});

export const POST = route(async (request) => {
  const user = await requireUser(request);
  const body = await readBody(request);
  const id = typeof body.id === 'string' ? body.id : '';
  if (body.action === 'cancel') return json({ ok: true, order: await cancelOrder(user, id) });
  if (body.action === 'pay') return json({ ok: true, order: await payOrder(user, id, body.paypalOrderId) });
  const input = parseOrder(body);
  await hit(await db(), ORDER_LIMIT, user.id);
  return json({ ok: true, order: await placeOrder(user, input) }, 201);
});
