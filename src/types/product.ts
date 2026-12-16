export type ProductSource = 'openfoodfacts';

export type NutritionFacts = {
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
};

export type ProductRecord = {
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
  nutrition: NutritionFacts | null;
  packaging: string[];
  countries: string[];
  manufacturer: string | null;
  source: ProductSource;
  sourceUrl: string;
  retrievedAt: string;
  lastModified: string | null;
};

export type ProductLookup =
  | { status: 'found'; product: ProductRecord; fromCache: boolean; stale: boolean }
  | { status: 'not-found' }
  | { status: 'error'; reason: 'network' | 'timeout' | 'rate-limit' | 'invalid' | 'unknown' };
