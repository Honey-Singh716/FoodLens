export type IngredientExplanation = {
  name: string;
  purposeEn: string;
  purposeHi: string;
  category: string;
};

// Verified starter dictionary — mirrors backend dictionary.ts.
// Extend carefully; never add safety/toxicity claims without a reliable source.
const DICTIONARY: { name: string; aliases: string[]; purposeEn: string; purposeHi: string; category: string }[] = [
  { name: 'salt', aliases: ['sodium chloride'], purposeEn: 'Seasoning and preservation.', purposeHi: 'स्वाद और संरक्षण के लिए।', category: 'seasoning' },
  { name: 'sugar', aliases: ['sucrose'], purposeEn: 'Sweetener.', purposeHi: 'मिठास के लिए।', category: 'sweetener' },
  { name: 'glucose syrup', aliases: ['corn syrup'], purposeEn: 'Sweetener and texture agent.', purposeHi: 'मिठास और बनावट के लिए।', category: 'sweetener' },
  { name: 'palm oil', aliases: [], purposeEn: 'Vegetable fat used for texture and shelf life.', purposeHi: 'बनावट और शेल्फ लाइफ के लिए वनस्पति वसा।', category: 'fat' },
  { name: 'wheat flour', aliases: ['maida', 'refined flour'], purposeEn: 'Milled wheat used as the base ingredient.', purposeHi: 'आधार सामग्री के रूप में पिसा गेहूँ।', category: 'base' },
  { name: 'milk solids', aliases: ['milk powder'], purposeEn: 'Concentrated milk solids for flavour and texture.', purposeHi: 'स्वाद और बनावट के लिए गाढ़ा दूध।', category: 'dairy' },
  { name: 'cocoa solids', aliases: ['cocoa'], purposeEn: 'Provides chocolate flavour and colour.', purposeHi: 'चॉकलेट का स्वाद और रंग देता है।', category: 'flavour' },
  { name: 'emulsifier', aliases: ['lecithin'], purposeEn: 'Helps oil and water mix evenly.', purposeHi: 'तेल और पानी को समान रूप से मिलाता है।', category: 'emulsifier' },
  { name: 'preservative', aliases: ['sodium benzoate', 'potassium sorbate'], purposeEn: 'Inhibits microbial growth to extend shelf life.', purposeHi: 'शेल्फ लाइफ बढ़ाने के लिए सूक्ष्मजीव रोकता है।', category: 'preservative' },
  { name: 'acidity regulator', aliases: ['citric acid', 'malic acid'], purposeEn: 'Controls tartness and helps preservation.', purposeHi: 'खट्टास नियंत्रित करता है और संरक्षण में मदद करता है।', category: 'acidity-regulator' },
  { name: 'colour', aliases: ['caramel colour'], purposeEn: 'Adds or restores colour.', purposeHi: 'रंग जोड़ता या बहाल करता है।', category: 'colour' },
  { name: 'flavouring', aliases: ['natural flavour', 'artificial flavour'], purposeEn: 'Adds taste or aroma.', purposeHi: 'स्वाद या खुशबू जोड़ता है।', category: 'flavouring' },
  { name: 'thickener', aliases: ['modified starch', 'guar gum', 'xanthan gum'], purposeEn: 'Gives texture and prevents separation.', purposeHi: 'बनावट देता है और अलगाव रोकता है।', category: 'thickener' },
  { name: 'stabilizer', aliases: [], purposeEn: 'Keeps mixtures consistent over time.', purposeHi: 'मिश्रण को समय के साथ स्थिर रखता है।', category: 'stabilizer' },
  { name: 'antioxidant', aliases: ['tocopherols', 'vitamin e'], purposeEn: 'Slows fat oxidation and rancidity.', purposeHi: 'वसा के ऑक्सीकरण और विकृतगंधिता धीमी करता है।', category: 'antioxidant' },
];

function localLookup(name: string): IngredientExplanation | null {
  const needle = name.trim().toLowerCase();
  if (!needle) {
    return null;
  }
  const hit = DICTIONARY.find(
    (item) =>
      item.name === needle ||
      needle.includes(item.name) ||
      item.name.includes(needle) ||
      item.aliases.some((alias) => needle.includes(alias) || alias.includes(needle)),
  );
  return hit ? { name: hit.name, purposeEn: hit.purposeEn, purposeHi: hit.purposeHi, category: hit.category } : null;
}

export async function explainIngredient(name: string, language: 'en' | 'hi'): Promise<IngredientExplanation | null> {
  // Try the backend dictionary first when configured (shared, extensible).
  const { apiUrl } = await import('@/services/api');
  const url = apiUrl(`/api/ingredients/${encodeURIComponent(name)}`);
  if (url) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const response = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);
      if (response.ok) {
        const body = (await response.json()) as { ingredient?: { name: string; purposeEn: string; purposeHi: string; category: string } };
        if (body.ingredient) {
          return body.ingredient;
        }
      }
    } catch {
      // fall through to local dictionary
    }
  }
  return localLookup(name);
}
