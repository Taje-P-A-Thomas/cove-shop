// The live catalogue: each product's price, sale price and stock as Postgres holds them.
import type { ApiProduct } from '../src/lib/apiTypes';
import { db } from './db';

export async function listProducts(): Promise<ApiProduct[]> {
  const { rows } = await (
    await db()
  ).query<{ id: string; price: number; was_price: number | null; stock: number }>(
    'SELECT id, price, was_price, stock FROM products ORDER BY id',
  );
  return rows.map((r) => ({ id: r.id, price: r.price, was: r.was_price, stock: r.stock }));
}
