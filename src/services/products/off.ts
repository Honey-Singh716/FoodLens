import type { NutritionFacts, ProductRecord, ProductSource } from '@/types/product';

const API_BASE = 'https://world.openfoodfacts.org/api/v2/product';
const PRODUCT_PAGE = 'https://world.openfoodfacts.org/product';
const TIMEOUT_MS = 12_000;

const FIELDS = [
  'code',
  'product_name',
  'brands',
  'quantity',
  'image_front_url',
  'image_url',
  'categories_tags',
  'ingredients_text',
  'allergens_tags',
  'traces_tags',
  'additives_tags',
  'nutriments',
  'packaging_tags',
  'countries_tags',
  'manufacturing_places',
  'last_modified_t',
].join(',');

type OffNutriments = Record<string, number | string | null | undefined>;

type OffProduct = {
  code?: string;
  product_name?: string;
  brands?: string;
  quantity?: string;
  image_front_url?: string;
  image_url?: string;
  categories_tags?: string[];
  ingredients_text?: string;
  allergens_tags?: string[];
  traces_tags?: string[];
  additives_tags?: string[];
  nutriments?: OffNutriments;
  packaging_tags?: string[];
  countries_tags?: string[];
  manufacturing_places?: string;
  last_modified_t?: number;
};

type OffResponse = {
  status?: number;
  status_verbose?: string;
  product?: OffProduct;
};

function text(value: string | null | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function tagList(value: string[] | undefined) {
  return Array.isArray(value) ? value.filter((item) => typeof item === 'string' && item.length > 0) : [];
}

function num(value: number | string | null | undefined) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function normalizeNutrition(nutriments: OffNutriments | undefined): NutritionFacts | null {
  if (!nutriments || typeof nutriments !== 'object') {
    return null;
  }
  const facts: NutritionFacts = {
    energyKcal: num(nutriments['energy-kcal_100g'] ?? nutriments['energy-kcal']),
    energyKj: num(nutriments['energy-kj_100g'] ?? nutriments['energy-kj']),
    fat: num(nutriments['fat_100g'] ?? nutriments.fat),
    saturatedFat: num(nutriments['saturated-fat_100g'] ?? nutriments['saturated-fat']),
    carbohydrates: num(nutriments['carbohydrates_100g'] ?? nutriments.carbohydrates),
    sugars: num(nutriments['sugars_100g'] ?? nutriments.sugars),
    fiber: num(nutriments['fiber_100g'] ?? nutriments.fiber),
    proteins: num(nutriments['proteins_100g'] ?? nutriments.proteins),
    salt: num(nutriments['salt_100g'] ?? nutriments.salt),
    sodium: num(nutriments['sodium_100g'] ?? nutriments.sodium),
  };
  return Object.values(facts).some((value) => value !== null) ? facts : null;
}

export function normalizeOffProduct(raw: OffProduct, code: string): ProductRecord {
  return {
    code: text(raw.code) ?? code,
    name: text(raw.product_name),
    brand: text(raw.brands),
    quantity: text(raw.quantity),
    imageUrl: text(raw.image_front_url) ?? text(raw.image_url),
    categories: tagList(raw.categories_tags).map((tag) => tag.replace(/^en:/, '')),
    ingredientsText: text(raw.ingredients_text),
    allergens: tagList(raw.allergens_tags).map((tag) => tag.replace(/^[a-z]{2}:/, '')),
    traces: tagList(raw.traces_tags).map((tag) => tag.replace(/^[a-z]{2}:/, '')),
    additives: tagList(raw.additives_tags).map((tag) => tag.replace(/^[a-z]{2}:/, '')),
    nutrition: normalizeNutrition(raw.nutriments),
    packaging: tagList(raw.packaging_tags).map((tag) => tag.replace(/^[a-z]{2}:/, '')),
    countries: tagList(raw.countries_tags).map((tag) => tag.replace(/^[a-z]{2}:/, '')),
    manufacturer: text(raw.manufacturing_places),
    source: 'openfoodfacts' as ProductSource,
    sourceUrl: `${PRODUCT_PAGE}/${encodeURIComponent(code)}`,
    retrievedAt: new Date().toISOString(),
    lastModified:
      typeof raw.last_modified_t === 'number' && Number.isFinite(raw.last_modified_t)
        ? new Date(raw.last_modified_t * 1000).toISOString()
        : null,
  };
}

export type FetchFailure = 'network' | 'timeout' | 'rate-limit' | 'invalid' | 'unknown';

export async function fetchOffProduct(code: string): Promise<
  | { status: 'found'; product: ProductRecord }
  | { status: 'not-found' }
  | { status: 'error'; reason: FetchFailure }
> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${API_BASE}/${encodeURIComponent(code)}.json?fields=${FIELDS}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (response.status === 404) {
      return { status: 'not-found' };
    }
    if (response.status === 429) {
      return { status: 'error', reason: 'rate-limit' };
    }
    if (!response.ok) {
      return { status: 'error', reason: 'unknown' };
    }
    const body = (await response.json()) as OffResponse;
    if (body.status !== 1 || !body.product) {
      return { status: 'not-found' };
    }
    return { status: 'found', product: normalizeOffProduct(body.product, code) };
  } catch (error) {
    const aborted = error instanceof Error && error.name === 'AbortError';
    return { status: 'error', reason: aborted ? 'timeout' : 'network' };
  } finally {
    clearTimeout(timer);
  }
}
