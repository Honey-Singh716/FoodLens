import { lookupViaBackend } from '@/services/products/backend';
import { fetchOffProduct } from '@/services/products/off';
import { isCacheFresh, readCachedProduct, writeCachedProduct } from '@/services/products/cache';
import { seedResolvedProduct } from '@/services/products/resolver';
import type { ProductLookup, ProductRecord } from '@/types/product';
import { normalizeBarcode } from '@/utils/barcode';

const inflight = new Map<string, Promise<ProductLookup>>();

function cachedResult(cached: { product: ProductRecord; fetchedAt: string }, stale: boolean): ProductLookup {
  seedResolvedProduct(cached.product);
  return { status: 'found', product: cached.product, fromCache: true, stale };
}

async function lookup(code: string): Promise<ProductLookup> {
  const normalized = normalizeBarcode(code);
  if (!normalized) {
    return { status: 'error', reason: 'invalid' };
  }

  const viaBackend = await lookupViaBackend(normalized);
  if (viaBackend) {
    if (viaBackend.status === 'found') {
      await writeCachedProduct(viaBackend.product);
      seedResolvedProduct(viaBackend.product);
    }
    return viaBackend;
  }

  const cached = await readCachedProduct(normalized);
  if (cached && isCacheFresh(cached.fetchedAt)) {
    return cachedResult(cached, false);
  }

  const result = await fetchOffProduct(normalized);
  if (result.status === 'found') {
    await writeCachedProduct(result.product);
    seedResolvedProduct(result.product);
    return { status: 'found', product: result.product, fromCache: false, stale: false };
  }
  if (result.status === 'error' && cached) {
    return cachedResult(cached, true);
  }
  return result;
}

export function getProduct(code: string): Promise<ProductLookup> {
  const normalized = normalizeBarcode(code) ?? code;
  const pending = inflight.get(normalized);
  if (pending) {
    return pending;
  }
  const promise = lookup(normalized).finally(() => {
    inflight.delete(normalized);
  });
  inflight.set(normalized, promise);
  return promise;
}
