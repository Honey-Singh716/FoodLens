import type { Session } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { create } from 'zustand';

import { supabase, supabaseConfigured } from '@/services/supabase';
import { useAppStore } from '@/store/use-app-store';
import type { Language, PersonalSnapshot, ThemePreference } from '@/types/records';

export type AuthState = {
  configured: boolean;
  session: Session | null;
  loading: boolean;
};

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'offline' | 'error';

export type SyncResult =
  | { ok: true; syncedAt: string }
  | { ok: false; reason: 'unauthenticated' | 'offline' | 'error' };

type SyncStore = {
  status: SyncStatus;
  lastSyncedAt: string | null;
  reset: () => void;
};

export const useSyncStore = create<SyncStore>((set) => ({
  status: 'idle',
  lastSyncedAt: null,
  reset: () => set({ status: 'idle', lastSyncedAt: null }),
}));

export function getUserDisplayName(session: Session | null): string | null {
  if (!session?.user) {
    return null;
  }
  const meta = session.user.user_metadata as Record<string, unknown> | undefined;
  const fullName = typeof meta?.full_name === 'string' ? meta.full_name.trim() : '';
  if (fullName) {
    return fullName;
  }
  const name = typeof meta?.name === 'string' ? meta.name.trim() : '';
  if (name) {
    return name;
  }
  return null;
}

export function getUserInitials(session: Session | null): string {
  if (!session?.user) {
    return '';
  }
  const displayName = getUserDisplayName(session);
  if (displayName) {
    const parts = displayName.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return displayName.slice(0, 2).toUpperCase();
  }
  const email = session.user.email?.trim() ?? '';
  if (email) {
    const local = email.split('@')[0] ?? '';
    const segments = local.split(/[._-]+/).filter(Boolean);
    if (segments.length >= 2) {
      return `${segments[0][0]}${segments[1][0]}`.toUpperCase();
    }
    return local.slice(0, 2).toUpperCase();
  }
  return '';
}

export function useAuthSession() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    void getSession()
      .then((next) => {
        if (alive) {
          setSession(next);
          setLoading(false);
        }
      })
      .catch(() => {
        if (alive) {
          setLoading(false);
        }
      });
    if (!supabase) {
      return () => {
        alive = false;
      };
    }
    const { data } = supabase.auth.onAuthStateChange((_event: string, next: Session | null) => {
      if (alive) {
        setSession(next);
        setLoading(false);
        if (!next) {
          useSyncStore.getState().reset();
        }
      }
    });
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, []);

  return { session, setSession, loading };
}

export async function getSession(): Promise<Session | null> {
  if (!supabase) {
    return null;
  }
  const { data } = await supabase.auth.getSession();
  return data.session;
}

export async function signIn(email: string, password: string) {
  if (!supabase) {
    throw new Error('supabase_not_configured');
  }
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    throw error;
  }
  return data.session;
}

export async function signUp(email: string, password: string) {
  if (!supabase) {
    throw new Error('supabase_not_configured');
  }
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) {
    throw error;
  }
  return data.session;
}

export async function signOut() {
  if (!supabase) {
    return;
  }
  await supabase.auth.signOut();
  useSyncStore.getState().reset();
}

function isNetworkFailure(error: unknown): boolean {
  const message =
    error instanceof Error
      ? error.message.toLowerCase()
      : typeof error === 'object' && error !== null && 'message' in error
        ? String((error as { message: unknown }).message).toLowerCase()
        : '';
  return (
    message.includes('network') ||
    message.includes('fetch') ||
    message.includes('failed to fetch') ||
    message.includes('timeout') ||
    message.includes('offline')
  );
}

function snapshotOf(state: ReturnType<typeof useAppStore.getState>): PersonalSnapshot {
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
  };
}

/** Push guest/local data to the user's cloud rows. Returns success or failure reason. */
export async function pushSnapshot(userId: string): Promise<{ ok: true } | { ok: false; reason: 'offline' | 'error' }> {
  if (!supabase) {
    return { ok: false, reason: 'error' };
  }
  const snap = snapshotOf(useAppStore.getState());
  try {
    const tasks: PromiseLike<{ error: unknown }>[] = [];
    if (snap.history.length > 0) {
      tasks.push(
        supabase.from('scan_history').upsert(
          snap.history.map((item) => ({
            user_id: userId,
            barcode: item.code,
            scanned_at: item.scannedAt,
          })),
          { onConflict: 'user_id,barcode,scanned_at', ignoreDuplicates: false },
        ),
      );
    }
    if (snap.saved.length > 0) {
      tasks.push(
        supabase.from('saved_products').upsert(
          snap.saved.map((item) => ({ user_id: userId, barcode: item.code, saved_at: item.savedAt })),
          { onConflict: 'user_id,barcode', ignoreDuplicates: true },
        ),
      );
    }
    if (snap.pantry.length > 0) {
      tasks.push(
        supabase.from('pantry_items').upsert(
          snap.pantry.map((item) => ({
            id: item.id,
            user_id: userId,
            barcode: item.code,
            quantity: item.quantity,
            purchase_date: item.purchaseDate,
            expiry_date: item.expiryDate,
            reminder_enabled: item.reminderEnabled,
          })),
        ),
      );
    }
    tasks.push(
      supabase.from('user_preferences').upsert({
        user_id: userId,
        preferences: {
          language: snap.language,
          themePreference: snap.themePreference,
          prices: snap.prices,
          compare: snap.compare,
        },
        updated_at: new Date().toISOString(),
      }),
    );

    const results = await Promise.all(tasks);
    const failed = results.find((res) => res.error);
    if (failed?.error) {
      return { ok: false, reason: isNetworkFailure(failed.error) ? 'offline' : 'error' };
    }
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: isNetworkFailure(error) ? 'offline' : 'error' };
  }
}

type RemoteRows = {
  saved: { barcode: string | null; saved_at: string }[];
  history: { barcode: string; scanned_at: string }[];
  pantry: {
    id: string;
    barcode: string;
    quantity: number;
    purchase_date: string | null;
    expiry_date: string | null;
    reminder_enabled: boolean;
    created_at: string;
  }[];
  prefs: { preferences: { language?: string; themePreference?: string; prices?: Record<string, string>; compare?: string[] } | null }[];
};

/** Merge remote rows into local store. Remote items not present locally are added. */
export async function pullSnapshot(userId: string): Promise<{ ok: true } | { ok: false; reason: 'offline' | 'error' }> {
  if (!supabase) {
    return { ok: false, reason: 'error' };
  }
  try {
    const [saved, history, pantry, prefs] = await Promise.all([
      supabase.from('saved_products').select('barcode, saved_at').eq('user_id', userId),
      supabase.from('scan_history').select('barcode, scanned_at').eq('user_id', userId).order('scanned_at', { ascending: false }).limit(80),
      supabase.from('pantry_items').select('id, barcode, quantity, purchase_date, expiry_date, reminder_enabled, created_at').eq('user_id', userId),
      supabase.from('user_preferences').select('preferences').eq('user_id', userId).maybeSingle(),
    ]);
    const firstError = saved.error ?? history.error ?? pantry.error ?? prefs.error;
    if (firstError) {
      return { ok: false, reason: isNetworkFailure(firstError) ? 'offline' : 'error' };
    }
    const remote: RemoteRows = {
      saved: saved.data ?? [],
      history: history.data ?? [],
      pantry: pantry.data ?? [],
      prefs: prefs.data ? [prefs.data as RemoteRows['prefs'][number]] : [],
    };
    const store = useAppStore.getState();

    const savedCodes = new Set(store.saved.map((item) => item.code));
    const historyCodes = new Set(store.history.map((item) => item.code));
    const pantryIds = new Set(store.pantry.map((item) => item.id));

    useAppStore.setState({
      saved: [
        ...store.saved,
        ...remote.saved
          .filter((row) => row.barcode && !savedCodes.has(row.barcode))
          .map((row) => ({ code: row.barcode as string, savedAt: row.saved_at })),
      ],
      history: [
        ...store.history,
        ...remote.history
          .filter((row) => !historyCodes.has(row.barcode))
          .map((row) => ({ id: `remote-${row.barcode}-${row.scanned_at}`, code: row.barcode, scannedAt: row.scanned_at, method: 'barcode' as const })),
      ].slice(0, 80),
      pantry: [
        ...store.pantry,
        ...remote.pantry
          .filter((row) => !pantryIds.has(row.id))
          .map((row) => ({
            id: row.id,
            code: row.barcode,
            quantity: Number(row.quantity) || 1,
            purchaseDate: row.purchase_date,
            expiryDate: row.expiry_date,
            reminderEnabled: row.reminder_enabled,
            createdAt: row.created_at,
          })),
      ],
      ...(remote.prefs[0]?.preferences
        ? {
            language: (remote.prefs[0].preferences.language === 'hi' ? 'hi' : 'en') as Language,
            themePreference: (['system', 'light', 'dark'].includes(remote.prefs[0].preferences.themePreference ?? '')
              ? remote.prefs[0].preferences.themePreference
              : 'system') as ThemePreference,
            prices: remote.prefs[0].preferences.prices ?? store.prices,
            compare: remote.prefs[0].preferences.compare ?? store.compare,
          }
        : {}),
    });
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: isNetworkFailure(error) ? 'offline' : 'error' };
  }
}

let syncInFlight: Promise<SyncResult> | null = null;

export function syncNow(): Promise<SyncResult> {
  if (syncInFlight) {
    return syncInFlight;
  }
  syncInFlight = (async (): Promise<SyncResult> => {
    const session = await getSession();
    if (!session?.user) {
      useSyncStore.setState({ status: 'idle' });
      return { ok: false, reason: 'unauthenticated' };
    }
    useSyncStore.setState({ status: 'syncing' });
    const pullRes = await pullSnapshot(session.user.id);
    if (!pullRes.ok) {
      useSyncStore.setState({ status: pullRes.reason });
      return pullRes;
    }
    const pushRes = await pushSnapshot(session.user.id);
    if (!pushRes.ok) {
      useSyncStore.setState({ status: pushRes.reason });
      return pushRes;
    }
    const syncedAt = new Date().toISOString();
    useSyncStore.setState({ status: 'synced', lastSyncedAt: syncedAt });
    return { ok: true, syncedAt };
  })().finally(() => {
    syncInFlight = null;
  });

  return syncInFlight;
}

export { supabaseConfigured };
