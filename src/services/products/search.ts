export type ProductHit = {
  code: string;
  name: string | null;
  brand: string | null;
  imageUrl: string | null;
};

type OffSearchResponse = {
  products?: {
    code?: string;
    product_name?: string;
    brands?: string;
    image_front_url?: string;
    image_url?: string;
  }[];
};

const SEARCH_URL = 'https://world.openfoodfacts.org/cgi/search.pl';
const PAGE_SIZE = 20;

const CATEGORY_TAGS: Record<string, string> = {
  biscuits: 'en:biscuits',
  snacks: 'en:snacks',
  beverages: 'en:beverages',
  breakfast: 'en:breakfasts',
  dairy: 'en:dairies',
  chocolates: 'en:chocolates',
  cereals: 'en:extruded-cereals,en:flakes-and-instant-cereals',
  sauces: 'en:sauces',
  frozen: 'en:frozen-foods',
  other: '',
};

export async function searchProducts(
  query: string,
  category: string,
  page = 1,
): Promise<{ hits: ProductHit[]; hasMore: boolean } | { error: 'network' | 'timeout' | 'unknown' }> {
  const params = new URLSearchParams({
    action: 'process',
    json: '1',
    page_size: String(PAGE_SIZE),
    page: String(page),
    fields: 'code,product_name,brands,image_front_url,image_url',
  });
  const trimmed = query.trim();
  if (trimmed) {
    params.set('search_terms', trimmed);
  } else if (category !== 'all' && CATEGORY_TAGS[category]) {
    params.set('tagtype_0', 'categories');
    params.set('tag_contains_0', 'contains');
    params.set('tag_0', CATEGORY_TAGS[category]);
  } else {
    return { hits: [], hasMore: false };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12_000);
  try {
    const response = await fetch(`${SEARCH_URL}?${params.toString()}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      return { error: 'unknown' };
    }
    const body = (await response.json()) as OffSearchResponse;
    const hits = (body.products ?? [])
      .filter((item) => typeof item.code === 'string' && /^\d+$/.test(item.code))
      .map((item) => ({
        code: item.code as string,
        name: item.product_name?.trim() || null,
        brand: item.brands?.trim() || null,
        imageUrl: item.image_front_url || item.image_url || null,
      }));
    return { hits, hasMore: hits.length >= PAGE_SIZE };
  } catch (error) {
    return { error: error instanceof Error && error.name === 'AbortError' ? 'timeout' : 'network' };
  } finally {
    clearTimeout(timer);
  }
}
