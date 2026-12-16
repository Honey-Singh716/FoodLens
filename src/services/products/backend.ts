import { apiUrl } from '@/services/api';
import type { ProductLookup, ProductRecord } from '@/types/product';

const BACKEND_TIMEOUT_MS = 8_000;

type BackendResponse = {
  status?: string;
  fromCache?: boolean;
  stale?: boolean;
  product?: ProductRecord;
  error?: string;
};

async function fetchBackendProduct(code: string): Promise<ProductLookup | null> {
  const url = apiUrl(`/api/products/barcode/${encodeURIComponent(code)}`);
  if (!url) {
    return null;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), BACKEND_TIMEOUT_MS);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (response.status === 404) {
      return { status: 'not-found' };
    }
    if (!response.ok) {
      return null; // fall back to the direct provider
    }
    const body = (await response.json()) as BackendResponse;
    if (body.status === 'found' && body.product) {
      return {
        status: 'found',
        product: body.product,
        fromCache: body.fromCache === true,
        stale: body.stale === true,
      };
    }
    return null;
  } catch {
    return null; // backend unreachable — fall back to direct provider
  } finally {
    clearTimeout(timer);
  }
}

export async function lookupViaBackend(code: string): Promise<ProductLookup | null> {
  return fetchBackendProduct(code);
}
