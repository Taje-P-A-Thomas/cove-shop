// Vercel function: /api/admin (shop owner, or the demo account's sandboxed view)
// GET                                           orders to pack and send, counts, low-stock list
// POST { action: 'status', id, status }         move an order to a later step
// POST { action: 'restock', productId, qty }    put 1 to 50 more on the shelf
import { ownerView, restockProduct, setStatus } from '../server/admin';
import { requireUser } from '../server/auth';
import { HttpError, json, preflight, readBody, route } from '../server/http';

export const OPTIONS = preflight;

export const GET = route(async (request) => json({ ok: true, ...(await ownerView(await requireUser(request))) }));

export const POST = route(async (request) => {
  const user = await requireUser(request);
  const body = await readBody(request);
  if (body.action === 'status') return json({ ok: true, order: await setStatus(user, body.id, body.status) });
  if (body.action === 'restock') {
    return json({ ok: true, product: await restockProduct(user, body.productId, body.qty) });
  }
  throw new HttpError(400, 'Unknown shop action.', 'invalid');
});
