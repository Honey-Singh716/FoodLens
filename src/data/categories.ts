export const categories = [
  { id: 'biscuits', en: 'Biscuits', hi: 'बिस्कुट' },
  { id: 'snacks', en: 'Snacks', hi: 'स्नैक्स' },
  { id: 'beverages', en: 'Beverages', hi: 'पेय' },
  { id: 'breakfast', en: 'Breakfast', hi: 'नाश्ता' },
  { id: 'dairy', en: 'Dairy', hi: 'डेयरी' },
  { id: 'chocolates', en: 'Chocolates', hi: 'चॉकलेट' },
  { id: 'cereals', en: 'Cereals', hi: 'सीरियल' },
  { id: 'sauces', en: 'Sauces', hi: 'सॉस' },
  { id: 'frozen', en: 'Frozen', hi: 'फ़्रोज़न' },
  { id: 'other', en: 'Other packaged foods', hi: 'अन्य पैक्ड खाद्य' },
] as const;

export type CategoryId = (typeof categories)[number]['id'];
