// Vercel function: GET /api/products
// The live catalogue: every product's price, sale price and stock from Postgres.
import { listProducts } from '../server/catalogue';
import { json, preflight, route } from '../server/http';

export const OPTIONS = preflight;

export const GET = route(async () => json({ ok: true, products: await listProducts() }));
