import { useEffect, useState } from 'react';

import { lookupViaBackend } from '@/services/products/backend';
import { readCachedProduct, writeCachedProduct } from '@/services/products/cache';
import { fetchOffProduct } from '@/services/products/off';
import { useAppStore } from '@/store/use-app-store';
import type { ProductRecord } from '@/types/product';
import type { ProductDisplayMeta } from '@/types/records';
import { normalizeBarcode } from '@/utils/barcode';

export type ResolvedProductSummary = {
  code: string;
  name: string | null;
  brand: string | null;
  imageUrl: string | null;
  status: 'resolved' | 'unresolved' | 'error';
};

type CacheEntry = {
  summary: ResolvedProductSummary;
  expiresAt: number;
};

const RESOLVED_TTL_MS = 30 * 60 * 1000;
const UNRESOLVED_TTL_MS = 10 * 60 * 1000;
const ERROR_COOLDOWN_MS = 60 * 1000;
const MAX_CONCURRENCY = 3;

const memoryCache = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<ResolvedProductSummary>>();

type QueueTask = () => void;
const networkQueue: QueueTask[] = [];
let activeNetworkCount = 0;

function enqueueNetwork<T>(work: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const run = () => {
      activeNetworkCount += 1;
      work()
        .then(resolve, reject)
        .finally(() => {
          activeNetworkCount -= 1;
          const next = networkQueue.shift();
          if (next) {
            next();
          }
        });
    };
    if (activeNetworkCount < MAX_CONCURRENCY) {
      run();
    } else {
      networkQueue.push(run);
    }
  });
}

function cleanText(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function fromProduct(code: string, product: ProductRecord): ResolvedProductSummary {
  const name = cleanText(product.name);
  const brand = cleanText(product.brand);
  const imageUrl = cleanText(product.imageUrl);
  return {
    code,
    name,
    brand,
    imageUrl,
    status: name ? 'resolved' : 'unresolved',
  };
}

function cacheSummary(summary: ResolvedProductSummary, ttlMs: number) {
  memoryCache.set(summary.code, {
    summary,
    expiresAt: Date.now() + ttlMs,
  });
}

function readMemorySummary(code: string): ResolvedProductSummary | null {
  const entry = memoryCache.get(code);
  if (!entry) {
    return null;
  }
  if (Date.now() > entry.expiresAt) {
    memoryCache.delete(code);
    return null;
  }
  return entry.summary;
}

/**
 * Seeds the in-memory resolver cache and updates persisted history/saved/pantry records
 * whenever a product lookup succeeds elsewhere in the app.
 */
export function seedResolvedProduct(product: ProductRecord) {
  const summary = fromProduct(product.code, product);
  cacheSummary(summary, summary.status === 'resolved' ? RESOLVED_TTL_MS : UNRESOLVED_TTL_MS);
  if (summary.name || summary.brand || summary.imageUrl) {
    useAppStore.getState().enrichProductMeta(product.code, {
      name: summary.name,
      brand: summary.brand,
      imageUrl: summary.imageUrl,
    });
  }
}

export function getImmediateSummary(
  code: string,
  initialMeta?: ProductDisplayMeta,
): ResolvedProductSummary | null {
  const key = normalizeBarcode(code) ?? code;
  const cached = readMemorySummary(key);
  const recordName = cleanText(initialMeta?.name);
  const recordBrand = cleanText(initialMeta?.brand);
  const recordImage = cleanText(initialMeta?.imageUrl);

  if (recordName) {
    return {
      code: key,
      name: recordName,
      brand: recordBrand ?? cached?.brand ?? null,
      imageUrl: recordImage ?? cached?.imageUrl ?? null,
      status: 'resolved',
    };
  }

  return cached;
}

async function resolveFromSources(normalized: string): Promise<ResolvedProductSummary> {
  // Priority 2: Local SQLite product cache
  const local = await readCachedProduct(normalized);
  if (local) {
    const summary = fromProduct(normalized, local.product);
    if (summary.status === 'resolved') {
      cacheSummary(summary, RESOLVED_TTL_MS);
      useAppStore.getState().enrichProductMeta(normalized, {
        name: summary.name,
        brand: summary.brand,
        imageUrl: summary.imageUrl,
      });
      return summary;
    }
  }

  // Priority 3 & 4: Shared backend catalog, then direct Open Food Facts API (bounded concurrency)
  return enqueueNetwork(async () => {
    const viaBackend = await lookupViaBackend(normalized);
    if (viaBackend) {
      if (viaBackend.status === 'found') {
        await writeCachedProduct(viaBackend.product);
        const summary = fromProduct(normalized, viaBackend.product);
        cacheSummary(summary, summary.status === 'resolved' ? RESOLVED_TTL_MS : UNRESOLVED_TTL_MS);
        if (summary.name || summary.brand || summary.imageUrl) {
          useAppStore.getState().enrichProductMeta(normalized, {
            name: summary.name,
            brand: summary.brand,
            imageUrl: summary.imageUrl,
          });
        }
        return summary;
      }
      if (viaBackend.status === 'not-found') {
        const unresolved: ResolvedProductSummary = {
          code: normalized,
          name: null,
          brand: null,
          imageUrl: null,
          status: 'unresolved',
        };
        cacheSummary(unresolved, UNRESOLVED_TTL_MS);
        return unresolved;
      }
    }

    const offResult = await fetchOffProduct(normalized);
    if (offResult.status === 'found') {
      await writeCachedProduct(offResult.product);
      const summary = fromProduct(normalized, offResult.product);
      cacheSummary(summary, summary.status === 'resolved' ? RESOLVED_TTL_MS : UNRESOLVED_TTL_MS);
      if (summary.name || summary.brand || summary.imageUrl) {
        useAppStore.getState().enrichProductMeta(normalized, {
          name: summary.name,
          brand: summary.brand,
          imageUrl: summary.imageUrl,
        });
      }
      return summary;
    }

    if (offResult.status === 'not-found') {
      const unresolved: ResolvedProductSummary = {
        code: normalized,
        name: null,
        brand: null,
        imageUrl: null,
        status: 'unresolved',
      };
      cacheSummary(unresolved, UNRESOLVED_TTL_MS);
      return unresolved;
    }

    const errored: ResolvedProductSummary = {
      code: normalized,
      name: null,
      brand: null,
      imageUrl: null,
      status: 'error',
    };
    cacheSummary(errored, ERROR_COOLDOWN_MS);
    return errored;
  });
}

/**
 * Resolves display metadata for a product barcode following priority:
 * 1. Existing product name stored with the record
 * 2. Local cache (memory + SQLite)
 * 3. Shared backend catalog
 * 4. Open Food Facts product lookup API
 * 5. Unresolved fallback (UI shows "Unknown product" + barcode)
 */
export function resolveProductSummary(
  code: string,
  initialMeta?: ProductDisplayMeta,
): Promise<ResolvedProductSummary> {
  // Priority 1: Existing product name stored with the record
  const immediate = getImmediateSummary(code, initialMeta);
  if (immediate) {
    return Promise.resolve(immediate);
  }

  const normalized = normalizeBarcode(code);
  if (!normalized) {
    return Promise.resolve({
      code,
      name: null,
      brand: cleanText(initialMeta?.brand),
      imageUrl: cleanText(initialMeta?.imageUrl),
      status: 'unresolved',
    });
  }

  const pending = inflight.get(normalized);
  if (pending) {
    return pending;
  }

  const promise = resolveFromSources(normalized).finally(() => {
    inflight.delete(normalized);
  });
  inflight.set(normalized, promise);
  return promise;
}

export function useResolvedProduct(code: string, initialMeta?: ProductDisplayMeta) {
  const immediate = getImmediateSummary(code, initialMeta);
  const [asyncSummary, setAsyncSummary] = useState<ResolvedProductSummary | null>(null);
  const needsAsync = immediate === null;

  useEffect(() => {
    if (!needsAsync) {
      return;
    }
    let alive = true;
    void resolveProductSummary(code, initialMeta).then((resolved) => {
      if (alive) {
        setAsyncSummary(resolved);
      }
    });
    return () => {
      alive = false;
    };
  }, [code, initialMeta, needsAsync]);

  const active = immediate ?? (asyncSummary?.code === (normalizeBarcode(code) ?? code) ? asyncSummary : null);
  const loading = needsAsync && active === null;

  return {
    loading,
    name: active?.name ?? cleanText(initialMeta?.name),
    brand: active?.brand ?? cleanText(initialMeta?.brand),
    imageUrl: active?.imageUrl ?? cleanText(initialMeta?.imageUrl),
    status: active?.status ?? (loading ? 'loading' : 'unresolved'),
  };
}

export function clearResolverMemoryCache() {
  memoryCache.clear();
}
