export type Language = 'en' | 'hi';
export type ThemePreference = 'system' | 'light' | 'dark';

export type HistoryEntry = {
  id: string;
  code: string;
  scannedAt: string;
  method: 'manual-entry' | 'barcode';
};

export type SavedEntry = {
  code: string;
  savedAt: string;
};

export type PantryItem = {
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
  language: Language;
  themePreference: ThemePreference;
};
