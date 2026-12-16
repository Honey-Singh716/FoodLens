import { pool } from '../../db.js';
import { fetchOffProduct, type NormalizedProduct } from '../../providers/off.js';

const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export type LookupResult =
  | { status: 'found'; product: NormalizedProduct; fromCache: boolean; stale: boolean }
  | { status: 'not-found' }
  | { status: 'error'; reason: 'network' | 'timeout' | 'rate-limit' | 'unknown' | 'db' };

type ProductRow = {
  barcode: string;
  payload: NormalizedProduct;
  retrieved_at: string;
};

const inflight = new Map<string, Promise<LookupResult>>();

async function readProduct(barcode: string): Promise<ProductRow | null> {
  const result = await pool.query<ProductRow>(
    `select barcode, payload, retrieved_at from products where barcode = $1`,
    [barcode],
  );
  return result.rows[0] ?? null;
}

function rowToResult(row: ProductRow, fromCache: boolean, stale: boolean): LookupResult {
  return { status: 'found', product: row.payload, fromCache, stale };
}

function isFresh(retrievedAt: string) {
  const time = Date.parse(retrievedAt);
  return Number.isFinite(time) && Date.now() - time < CACHE_TTL_MS;
}

async function upsertProduct(product: NormalizedProduct) {
  await pool.query(
    `insert into products (
       barcode, name, brand, quantity, image_url, categories, ingredients_text,
       allergens, traces, additives, nutrition, packaging, countries, manufacturer, payload,
       source, source_url, retrieved_at, last_modified
     ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)
     on conflict (barcode) do update set
       name = excluded.name,
       brand = excluded.brand,
       quantity = excluded.quantity,
       image_url = excluded.image_url,
       categories = excluded.categories,
       ingredients_text = excluded.ingredients_text,
       allergens = excluded.allergens,
       traces = excluded.traces,
       additives = excluded.additives,
       nutrition = excluded.nutrition,
       packaging = excluded.packaging,
       countries = excluded.countries,
       manufacturer = excluded.manufacturer,
       payload = excluded.payload,
       source = excluded.source,
       source_url = excluded.source_url,
       retrieved_at = excluded.retrieved_at,
       last_modified = excluded.last_modified,
       updated_at = now()`,
    [
      product.code,
      product.name,
      product.brand,
      product.quantity,
      product.imageUrl,
      JSON.stringify(product.categories),
      product.ingredientsText,
      JSON.stringify(product.allergens),
      JSON.stringify(product.traces),
      JSON.stringify(product.additives),
      product.nutrition ? JSON.stringify(product.nutrition) : null,
      JSON.stringify(product.packaging),
      JSON.stringify(product.countries),
      product.manufacturer,
      JSON.stringify(product),
      product.source,
      product.sourceUrl,
      product.retrievedAt,
      product.lastModified,
    ],
  );
}

async function lookup(barcode: string): Promise<LookupResult> {
  let cached: ProductRow | null = null;
  try {
    cached = await readProduct(barcode);
  } catch {
    return { status: 'error', reason: 'db' };
  }

  if (cached && isFresh(cached.retrieved_at)) {
    return rowToResult(cached, true, false);
  }

  const result = await fetchOffProduct(barcode);
  if (result.status === 'found') {
    try {
      await upsertProduct(result.product);
    } catch {
      // A catalog write failure must not hide a successful provider response.
    }
    return { status: 'found', product: result.product, fromCache: false, stale: false };
  }
  if (result.status === 'not-found') {
    return { status: 'not-found' };
  }
  if (cached) {
    return rowToResult(cached, true, true);
  }
  return { status: 'error', reason: result.reason };
}

export function getProductByBarcode(barcode: string): Promise<LookupResult> {
  const pending = inflight.get(barcode);
  if (pending) {
    return pending;
  }
  const promise = lookup(barcode).finally(() => inflight.delete(barcode));
  inflight.set(barcode, promise);
  return promise;
}
