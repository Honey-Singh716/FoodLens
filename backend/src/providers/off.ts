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
  product?: OffProduct;
};

export type NormalizedProduct = {
  code: string;
  name: string | null;
  brand: string | null;
  quantity: string | null;
  imageUrl: string | null;
  categories: string[];
  ingredientsText: string | null;
  allergens: string[];
  traces: string[];
  additives: string[];
  nutrition: {
    energyKcal: number | null;
    energyKj: number | null;
    fat: number | null;
    saturatedFat: number | null;
    carbohydrates: number | null;
    sugars: number | null;
    fiber: number | null;
    proteins: number | null;
    salt: number | null;
    sodium: number | null;
  } | null;
  packaging: string[];
  countries: string[];
  manufacturer: string | null;
  source: 'openfoodfacts';
  sourceUrl: string;
  retrievedAt: string;
  lastModified: string | null;
};

function text(value: string | null | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function tagList(value: string[] | undefined) {
  return Array.isArray(value) ? value.filter((item) => typeof item === 'string' && item.length > 0) : [];
}

function stripTag(tag: string) {
  return tag.replace(/^[a-z]{2}:/, '');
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

function normalizeNutrition(nutriments: OffNutriments | undefined): NormalizedProduct['nutrition'] {
  if (!nutriments || typeof nutriments !== 'object') {
    return null;
  }
  const facts: NonNullable<NormalizedProduct['nutrition']> = {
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

export function normalizeOffProduct(raw: OffProduct, code: string): NormalizedProduct {
  return {
    code: text(raw.code) ?? code,
    name: text(raw.product_name),
    brand: text(raw.brands),
    quantity: text(raw.quantity),
    imageUrl: text(raw.image_front_url) ?? text(raw.image_url),
    categories: tagList(raw.categories_tags).map(stripTag),
    ingredientsText: text(raw.ingredients_text),
    allergens: tagList(raw.allergens_tags).map(stripTag),
    traces: tagList(raw.traces_tags).map(stripTag),
    additives: tagList(raw.additives_tags).map(stripTag),
    nutrition: normalizeNutrition(raw.nutriments),
    packaging: tagList(raw.packaging_tags).map(stripTag),
    countries: tagList(raw.countries_tags).map(stripTag),
    manufacturer: text(raw.manufacturing_places),
    source: 'openfoodfacts',
    sourceUrl: `${PRODUCT_PAGE}/${encodeURIComponent(code)}`,
    retrievedAt: new Date().toISOString(),
    lastModified:
      typeof raw.last_modified_t === 'number' && Number.isFinite(raw.last_modified_t)
        ? new Date(raw.last_modified_t * 1000).toISOString()
        : null,
  };
}

export type ProviderResult =
  | { status: 'found'; product: NormalizedProduct }
  | { status: 'not-found' }
  | { status: 'error'; reason: 'network' | 'timeout' | 'rate-limit' | 'unknown' };

export async function fetchOffProduct(code: string): Promise<ProviderResult> {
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
