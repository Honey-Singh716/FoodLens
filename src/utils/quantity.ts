/**
 * Extract a comparable amount and unit from a free-text package quantity.
 * Returns grams or millilitres only — incompatible units return null.
 */
export function parseQuantity(quantity: string | null | undefined): { value: number; unit: 'g' | 'ml' } | null {
  if (!quantity) {
    return null;
  }
  const match = quantity.match(/(\d+(?:[.,]\d+)?)\s*(kg|g|ml|l|litre|liter|litres|liters)\b/i);
  if (!match) {
    return null;
  }
  const raw = Number(match[1].replace(',', '.'));
  if (!Number.isFinite(raw) || raw <= 0) {
    return null;
  }
  const unit = match[2].toLowerCase();
  if (unit === 'kg' || unit === 'l' || unit.startsWith('lit')) {
    return { value: unit === 'kg' ? raw * 1000 : raw * 1000, unit: unit === 'kg' ? 'g' : 'ml' };
  }
  if (unit === 'g') {
    return { value: raw, unit: 'g' };
  }
  if (unit === 'ml') {
    return { value: raw, unit: 'ml' };
  }
  return null;
}

/** Price per 100 g or 100 ml. Returns null when inputs are missing or units differ. */
export function pricePer100(priceText: string, quantity: string | null | undefined): number | null {
  const price = Number(priceText);
  const parsed = parseQuantity(quantity);
  if (!Number.isFinite(price) || price <= 0 || !parsed) {
    return null;
  }
  return (price / parsed.value) * 100;
}
