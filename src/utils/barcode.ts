const ACCEPTED_LENGTHS = new Set([6, 7, 8, 12, 13]);

/** Keep the barcode as printed text. Never coerce it through a number. */
export function normalizeBarcode(input: string) {
  const compact = input.replace(/[\s-]/g, '');
  if (!/^\d+$/.test(compact) || !ACCEPTED_LENGTHS.has(compact.length)) {
    return null;
  }
  return compact;
}

export function isPreviewCode(code: string) {
  return code === 'preview' || normalizeBarcode(code) === null;
}
