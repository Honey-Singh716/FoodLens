import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

import type {
  HistoryEntry,
  Language,
  PantryItem,
  PersonalSnapshot,
  ProductDisplayMeta,
  SavedEntry,
  ThemePreference,
} from '@/types/records';
import { createId } from '@/utils/id';

const STORAGE_KEY = 'foodlens.phase1';

type AppState = PersonalSnapshot & {
  hydrated: boolean;
  onboardingComplete: boolean;
  torchPreferred: boolean;
  recentSearches: string[];
  hydrate: () => Promise<void>;
  completeOnboarding: () => void;
  replayOnboarding: () => void;
  setLanguage: (language: Language) => void;
  setThemePreference: (themePreference: ThemePreference) => void;
  setTorchPreferred: (torchPreferred: boolean) => void;
  recordManualCode: (code: string, meta?: ProductDisplayMeta) => void;
  recordScan: (code: string, method: HistoryEntry['method'], meta?: ProductDisplayMeta) => void;
  removeHistory: (id: string) => void;
  clearHistory: () => void;
  toggleSaved: (code: string, meta?: ProductDisplayMeta) => Promise<boolean>;
  addPantryItem: (code: string, meta?: ProductDisplayMeta) => void;
  updatePantryItem: (id: string, patch: Partial<Pick<PantryItem, 'quantity' | 'purchaseDate' | 'expiryDate' | 'reminderEnabled'>>) => void;
  removePantryItem: (id: string) => void;
  enrichProductMeta: (code: string, meta: ProductDisplayMeta) => void;
  addRecentSearch: (query: string) => void;
  removeRecentSearch: (query: string) => void;
  clearRecentSearches: () => void;
  addToCompare: (code: string) => void;
  removeFromCompare: (code: string) => void;
  clearCompare: () => void;
  setPrice: (code: string, price: string) => void;
  clearPersonalData: () => void;
};

type Persisted = PersonalSnapshot & {
  onboardingComplete: boolean;
  torchPreferred: boolean;
  recentSearches: string[];
};

const emptyPersonal = {
  version: 1 as const,
  saved: [] as SavedEntry[],
  history: [] as HistoryEntry[],
  pantry: [] as PantryItem[],
  prices: {} as Record<string, string>,
  compare: [] as string[],
  recentSearches: [] as string[],
  language: 'en' as Language,
  themePreference: 'system' as ThemePreference,
};

let hydrateStarted = false;
let persistQueue: Promise<void> = Promise.resolve();

function schedulePersist(read: () => Persisted): Promise<boolean> {
  const job = persistQueue
    .catch(() => undefined)
    .then(async () => {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(read()));
      return true;
    });
  persistQueue = job.then(
    () => undefined,
    () => undefined,
  );
  return job.catch(() => false);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function readPersisted(raw: string): Partial<Persisted> | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) {
      return null;
    }
    return parsed as Partial<Persisted>;
  } catch {
    return null;
  }
}

function mergeMeta<T extends ProductDisplayMeta>(item: T, meta?: ProductDisplayMeta): T {
  if (!meta) {
    return item;
  }
  const nextName = meta.name?.trim() || item.name || null;
  const nextBrand = meta.brand?.trim() || item.brand || null;
  const nextImage = meta.imageUrl?.trim() || item.imageUrl || null;
  if (nextName === (item.name ?? null) && nextBrand === (item.brand ?? null) && nextImage === (item.imageUrl ?? null)) {
    return item;
  }
  return {
    ...item,
    name: nextName,
    brand: nextBrand,
    imageUrl: nextImage,
  };
}

export const useAppStore = create<AppState>((set, get) => {
  const snapshot = (): Persisted => {
    const state = get();
    return {
      version: 1,
      saved: state.saved,
      history: state.history,
      pantry: state.pantry,
      prices: state.prices,
      compare: state.compare,
      recentSearches: state.recentSearches,
      language: state.language,
      themePreference: state.themePreference,
      onboardingComplete: state.onboardingComplete,
      torchPreferred: state.torchPreferred,
    };
  };

  const persist = () => {
    void schedulePersist(snapshot);
  };

  return {
    ...emptyPersonal,
    hydrated: false,
    onboardingComplete: false,
    torchPreferred: false,
    hydrate: async () => {
      if (hydrateStarted) {
        return;
      }
      hydrateStarted = true;
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        const data = raw ? readPersisted(raw) : null;
        if (!data) {
          set({ hydrated: true });
          return;
        }
        set({
          hydrated: true,
          onboardingComplete: data.onboardingComplete === true,
          torchPreferred: data.torchPreferred === true,
          language: data.language === 'hi' ? 'hi' : 'en',
          themePreference:
            data.themePreference === 'light' || data.themePreference === 'dark'
              ? data.themePreference
              : 'system',
          saved: Array.isArray(data.saved) ? data.saved.filter((item) => item && typeof item.code === 'string') : [],
          history: Array.isArray(data.history)
            ? data.history.filter((item) => item && typeof item.code === 'string' && typeof item.id === 'string')
            : [],
          pantry: Array.isArray(data.pantry)
            ? data.pantry.filter((item) => item && typeof item.id === 'string' && typeof item.code === 'string')
            : [],
          prices: isRecord(data.prices) ? (data.prices as Record<string, string>) : {},
          compare: Array.isArray(data.compare) ? data.compare.filter((item) => typeof item === 'string').slice(0, 3) : [],
          recentSearches: Array.isArray(data.recentSearches)
            ? data.recentSearches.filter((item) => typeof item === 'string' && item.trim().length > 0).slice(0, 10)
            : [],
        });
      } catch {
        set({ hydrated: true });
      }
    },
    completeOnboarding: () => {
      set({ onboardingComplete: true });
      persist();
    },
    replayOnboarding: () => {
      set({ onboardingComplete: false });
      persist();
    },
    setLanguage: (language) => {
      set({ language });
      persist();
    },
    setThemePreference: (themePreference) => {
      set({ themePreference });
      persist();
    },
    setTorchPreferred: (torchPreferred) => {
      set({ torchPreferred });
      persist();
    },
    recordScan: (code, method, meta) => {
      const latest = get().history[0];
      if (latest && latest.code === code && Date.now() - Date.parse(latest.scannedAt) < 5000) {
        return;
      }
      const entry: HistoryEntry = {
        id: createId(),
        code,
        scannedAt: new Date().toISOString(),
        method,
        ...(meta?.name ? { name: meta.name } : {}),
        ...(meta?.brand ? { brand: meta.brand } : {}),
        ...(meta?.imageUrl ? { imageUrl: meta.imageUrl } : {}),
      };
      set({ history: [entry, ...get().history].slice(0, 80) });
      persist();
    },
    recordManualCode: (code, meta) => {
      get().recordScan(code, 'manual-entry', meta);
    },
    removeHistory: (id) => {
      set({ history: get().history.filter((item) => item.id !== id) });
      persist();
    },
    clearHistory: () => {
      set({ history: [] });
      persist();
    },
    toggleSaved: async (code, meta) => {
      const previous = get().saved;
      const exists = previous.some((item) => item.code === code);
      const next = exists
        ? previous.filter((item) => item.code !== code)
        : [
            {
              code,
              savedAt: new Date().toISOString(),
              ...(meta?.name ? { name: meta.name } : {}),
              ...(meta?.brand ? { brand: meta.brand } : {}),
              ...(meta?.imageUrl ? { imageUrl: meta.imageUrl } : {}),
            },
            ...previous,
          ];
      set({ saved: next });
      const ok = await schedulePersist(snapshot);
      if (!ok) {
        set({ saved: previous });
      }
      return ok;
    },
    addPantryItem: (code, meta) => {
      const item: PantryItem = {
        id: createId(),
        code,
        quantity: 1,
        purchaseDate: null,
        expiryDate: null,
        reminderEnabled: false,
        createdAt: new Date().toISOString(),
        ...(meta?.name ? { name: meta.name } : {}),
        ...(meta?.brand ? { brand: meta.brand } : {}),
        ...(meta?.imageUrl ? { imageUrl: meta.imageUrl } : {}),
      };
      set({ pantry: [item, ...get().pantry] });
      persist();
    },
    updatePantryItem: (id, patch) => {
      set({
        pantry: get().pantry.map((item) => (item.id === id ? { ...item, ...patch } : item)),
      });
      persist();
    },
    removePantryItem: (id) => {
      set({ pantry: get().pantry.filter((item) => item.id !== id) });
      persist();
    },
    enrichProductMeta: (code, meta) => {
      if (!meta.name && !meta.brand && !meta.imageUrl) {
        return;
      }
      const state = get();
      let changed = false;
      const nextHistory = state.history.map((item) => {
        if (item.code !== code) return item;
        const merged = mergeMeta(item, meta);
        if (merged !== item) changed = true;
        return merged;
      });
      const nextSaved = state.saved.map((item) => {
        if (item.code !== code) return item;
        const merged = mergeMeta(item, meta);
        if (merged !== item) changed = true;
        return merged;
      });
      const nextPantry = state.pantry.map((item) => {
        if (item.code !== code) return item;
        const merged = mergeMeta(item, meta);
        if (merged !== item) changed = true;
        return merged;
      });
      if (!changed) {
        return;
      }
      set({ history: nextHistory, saved: nextSaved, pantry: nextPantry });
      persist();
    },
    addRecentSearch: (query) => {
      const trimmed = query.trim();
      if (!trimmed) {
        return;
      }
      const deduped = [trimmed, ...get().recentSearches.filter((item) => item.toLowerCase() !== trimmed.toLowerCase())].slice(0, 10);
      set({ recentSearches: deduped });
      persist();
    },
    removeRecentSearch: (query) => {
      set({ recentSearches: get().recentSearches.filter((item) => item !== query) });
      persist();
    },
    clearRecentSearches: () => {
      set({ recentSearches: [] });
      persist();
    },
    addToCompare: (code) => {
      const current = get().compare.filter((item) => item !== code);
      set({ compare: [...current, code].slice(-3) });
      persist();
    },
    removeFromCompare: (code) => {
      set({ compare: get().compare.filter((item) => item !== code) });
      persist();
    },
    clearCompare: () => {
      set({ compare: [] });
      persist();
    },
    setPrice: (code, price) => {
      set({ prices: { ...get().prices, [code]: price } });
      persist();
    },
    clearPersonalData: () => {
      set({
        saved: [],
        history: [],
        pantry: [],
        prices: {},
        compare: [],
        recentSearches: [],
      });
      persist();
    },
  };
});
