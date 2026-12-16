import type { Session } from '@supabase/supabase-js';

import { supabase, supabaseConfigured } from '@/services/supabase';
import { useAppStore } from '@/store/use-app-store';
import type { Language, PersonalSnapshot, ThemePreference } from '@/types/records';

export type AuthState = {
  configured: boolean;
  session: Session | null;
  loading: boolean;
};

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
}

function snapshotOf(state: ReturnType<typeof useAppStore.getState>): PersonalSnapshot {
  return {
    version: 1,
    saved: state.saved,
    history: state.history,
    pantry: state.pantry,
    prices: state.prices,
    compare: state.compare,
    language: state.language,
    themePreference: state.themePreference,
  };
}

/** Push guest data to the user's cloud rows. Best-effort; never throws. */
export async function pushSnapshot(userId: string) {
  if (!supabase) {
    return;
  }
  const snap = snapshotOf(useAppStore.getState());
  try {
    await supabase.from('scan_history').upsert(
      snap.history.map((item) => ({
        user_id: userId,
        barcode: item.code,
        scanned_at: item.scannedAt,
      })),
      { onConflict: 'user_id,barcode,scanned_at', ignoreDuplicates: false },
    );
    await supabase.from('saved_products').upsert(
      snap.saved.map((item) => ({ user_id: userId, barcode: item.code, saved_at: item.savedAt })),
      { onConflict: 'user_id,barcode', ignoreDuplicates: true },
    );
    await supabase.from('pantry_items').upsert(
      snap.pantry.map((item) => ({
        id: item.id,
        user_id: userId,
        barcode: item.code,
        quantity: item.quantity,
        purchase_date: item.purchaseDate,
        expiry_date: item.expiryDate,
        reminder_enabled: item.reminderEnabled,
      })),
    );
    await supabase.from('user_preferences').upsert({
      user_id: userId,
      preferences: { language: snap.language, themePreference: snap.themePreference, prices: snap.prices, compare: snap.compare },
      updated_at: new Date().toISOString(),
    });
  } catch {
    // Sync is best-effort — local data remains authoritative on failure.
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
export async function pullSnapshot(userId: string) {
  if (!supabase) {
    return;
  }
  try {
    const [saved, history, pantry, prefs] = await Promise.all([
      supabase.from('saved_products').select('barcode, saved_at').eq('user_id', userId),
      supabase.from('scan_history').select('barcode, scanned_at').eq('user_id', userId).order('scanned_at', { ascending: false }).limit(80),
      supabase.from('pantry_items').select('id, barcode, quantity, purchase_date, expiry_date, reminder_enabled, created_at').eq('user_id', userId),
      supabase.from('user_preferences').select('preferences').eq('user_id', userId).maybeSingle(),
    ]);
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
  } catch {
    // Pull is best-effort.
  }
}

export async function syncNow() {
  const session = await getSession();
  if (!session?.user) {
    return;
  }
  await pullSnapshot(session.user.id);
  await pushSnapshot(session.user.id);
}

export { supabaseConfigured };
