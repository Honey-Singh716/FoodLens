export type Language = 'en' | 'hi';
export type ThemePreference = 'system' | 'light' | 'dark';

export type ProductDisplayMeta = {
  name?: string | null;
  brand?: string | null;
  imageUrl?: string | null;
};

export type HistoryEntry = ProductDisplayMeta & {
  id: string;
  code: string;
  scannedAt: string;
  method: 'manual-entry' | 'barcode';
};

export type SavedEntry = ProductDisplayMeta & {
  code: string;
  savedAt: string;
};

export type PantryItem = ProductDisplayMeta & {
  id: string;
  code: string;
  quantity: number;
  purchaseDate: string | null;
  expiryDate: string | null;
  reminderEnabled: boolean;
  createdAt: string;
};

export type PersonalSnapshot = {
  version: 1;
  saved: SavedEntry[];
  history: HistoryEntry[];
  pantry: PantryItem[];
  prices: Record<string, string>;
  compare: string[];
  recentSearches?: string[];
  language: Language;
  themePreference: ThemePreference;
};
