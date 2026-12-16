import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

import type {
  HistoryEntry,
  Language,
  PantryItem,
  PersonalSnapshot,
  SavedEntry,
  ThemePreference,
} from '@/types/records';
import { createId } from '@/utils/id';

const STORAGE_KEY = 'foodlens.phase1';

type AppState = PersonalSnapshot & {
  hydrated: boolean;
  onboardingComplete: boolean;
  torchPreferred: boolean;
  hydrate: () => Promise<void>;
  completeOnboarding: () => void;
  replayOnboarding: () => void;
  setLanguage: (language: Language) => void;
  setThemePreference: (themePreference: ThemePreference) => void;
  setTorchPreferred: (torchPreferred: boolean) => void;
  recordManualCode: (code: string) => void;
  recordScan: (code: string, method: HistoryEntry['method']) => void;
  removeHistory: (id: string) => void;
  clearHistory: () => void;
  toggleSaved: (code: string) => void;
  addPantryItem: (code: string) => void;
  updatePantryItem: (id: string, patch: Partial<Pick<PantryItem, 'quantity' | 'purchaseDate' | 'expiryDate' | 'reminderEnabled'>>) => void;
  removePantryItem: (id: string) => void;
  addToCompare: (code: string) => void;
  removeFromCompare: (code: string) => void;
  clearCompare: () => void;
  setPrice: (code: string, price: string) => void;
  clearPersonalData: () => void;
};

type Persisted = PersonalSnapshot & {
  onboardingComplete: boolean;
  torchPreferred: boolean;
};

const emptyPersonal = {
  version: 1 as const,
  saved: [] as SavedEntry[],
  history: [] as HistoryEntry[],
  pantry: [] as PantryItem[],
  prices: {} as Record<string, string>,
  compare: [] as string[],
  language: 'en' as Language,
  themePreference: 'system' as ThemePreference,
};

let hydrateStarted = false;
let persistQueue: Promise<void> = Promise.resolve();

function schedulePersist(read: () => Persisted) {
  persistQueue = persistQueue
    .catch(() => undefined)
    .then(async () => {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(read()));
    });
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

export const useAppStore = create<AppState>((set, get) => {
  const persist = () => {
    const state = get();
    schedulePersist(() => ({
      version: 1,
      saved: state.saved,
      history: state.history,
      pantry: state.pantry,
      prices: state.prices,
      compare: state.compare,
      language: state.language,
      themePreference: state.themePreference,
      onboardingComplete: state.onboardingComplete,
      torchPreferred: state.torchPreferred,
    }));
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
    recordScan: (code, method) => {
      const latest = get().history[0];
      if (latest && latest.code === code && Date.now() - Date.parse(latest.scannedAt) < 5000) {
        return;
      }
      const entry: HistoryEntry = {
        id: createId(),
        code,
        scannedAt: new Date().toISOString(),
        method,
      };
      set({ history: [entry, ...get().history].slice(0, 80) });
      persist();
    },
    recordManualCode: (code) => {
      get().recordScan(code, 'manual-entry');
    },
    removeHistory: (id) => {
      set({ history: get().history.filter((item) => item.id !== id) });
      persist();
    },
    clearHistory: () => {
      set({ history: [] });
      persist();
    },
    toggleSaved: (code) => {
      const exists = get().saved.some((item) => item.code === code);
      set({
        saved: exists
          ? get().saved.filter((item) => item.code !== code)
          : [{ code, savedAt: new Date().toISOString() }, ...get().saved],
      });
      persist();
    },
    addPantryItem: (code) => {
      const item: PantryItem = {
        id: createId(),
        code,
        quantity: 1,
        purchaseDate: null,
        expiryDate: null,
        reminderEnabled: false,
        createdAt: new Date().toISOString(),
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
      });
      persist();
    },
  };
});
