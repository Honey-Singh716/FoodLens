import * as SQLite from 'expo-sqlite';

import type { ProductRecord } from '@/types/product';

const DB_NAME = 'foodlens.db';
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function getDb() {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync(DB_NAME);
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS product_cache (
          code TEXT PRIMARY KEY NOT NULL,
          payload TEXT NOT NULL,
          fetched_at TEXT NOT NULL
        );
      `);
      return db;
    })();
  }
  return dbPromise;
}

export async function readCachedProduct(code: string): Promise<{ product: ProductRecord; fetchedAt: string } | null> {
  try {
    const db = await getDb();
    const row = await db.getFirstAsync<{ payload: string; fetched_at: string }>(
      'SELECT payload, fetched_at FROM product_cache WHERE code = ?',
      [code],
    );
    if (!row) {
      return null;
    }
    return { product: JSON.parse(row.payload) as ProductRecord, fetchedAt: row.fetched_at };
  } catch {
    return null;
  }
}

export async function writeCachedProduct(product: ProductRecord) {
  try {
    const db = await getDb();
    await db.runAsync(
      'INSERT OR REPLACE INTO product_cache (code, payload, fetched_at) VALUES (?, ?, ?)',
      [product.code, JSON.stringify(product), product.retrievedAt],
    );
  } catch {
    // Cache writes are best-effort; a full or unavailable database must not break lookups.
  }
}

export function isCacheFresh(fetchedAt: string) {
  const fetched = Date.parse(fetchedAt);
  return Number.isFinite(fetched) && Date.now() - fetched < CACHE_TTL_MS;
}
