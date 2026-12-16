import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Share, TextInput, View } from 'react-native';
import type { Session } from '@supabase/supabase-js';

import { AppText, Button, Card, Icon, Notice, Screen, Segmented } from '@/components/ui/core';
import { useCopy } from '@/hooks/use-copy';
import { useAppStore } from '@/store/use-app-store';
import { useColors } from '@/theme/ThemeProvider';
import { supabase } from '@/services/supabase';
import { getSession, signIn, signOut, signUp, supabaseConfigured, syncNow } from '@/services/sync';
import type { Language, ThemePreference } from '@/types/records';

export function ProfileScreen() {
  const t = useCopy();
  const colors = useColors();
  const language = useAppStore((state) => state.language);
  const themePreference = useAppStore((state) => state.themePreference);
  const setLanguage = useAppStore((state) => state.setLanguage);
  const setThemePreference = useAppStore((state) => state.setThemePreference);
  const replayOnboarding = useAppStore((state) => state.replayOnboarding);
  const clearPersonalData = useAppStore((state) => state.clearPersonalData);
  const historyCount = useAppStore((state) => state.history.length);
  const savedCount = useAppStore((state) => state.saved.length);
  const pantryCount = useAppStore((state) => state.pantry.length);

  const exportData = async () => {
    const snapshot = useAppStore.getState();
    const payload = JSON.stringify(
      {
        version: 1,
        exportedAt: new Date().toISOString(),
        saved: snapshot.saved,
        history: snapshot.history,
        pantry: snapshot.pantry,
        prices: snapshot.prices,
        compare: snapshot.compare,
        language: snapshot.language,
        themePreference: snapshot.themePreference,
      },
      null,
      2,
    );
    await Share.share({ message: payload });
  };

  const confirmDelete = () => {
    Alert.alert(t('deleteTitle'), t('deleteBody'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('delete'),
        style: 'destructive',
        onPress: () => {
          clearPersonalData();
          Alert.alert(t('deleteTitle'), t('deleteBody'));
        },
      },
    ]);
  };

  return (
    <Screen tab>
      <AppText variant="title">{t('profile')}</AppText>
      <Card>
        <View style={styles.row}>
          <View style={[styles.avatar, { backgroundColor: colors.sage }]}>
            <Icon name="person" color={colors.primary} size={26} />
          </View>
          <View style={styles.flex}>
            <AppText variant="heading">{t('guest')}</AppText>
            <AppText variant="caption" tone="secondary">
              {t('profileBody')}
            </AppText>
          </View>
        </View>
      </Card>

      <AccountCard />

      <AppText variant="heading">{t('language')}</AppText>
      <Segmented<Language>
        value={language}
        onChange={setLanguage}
        options={[
          { value: 'en', label: t('english') },
          { value: 'hi', label: t('hindi') },
        ]}
      />
      <AppText variant="heading">{t('appearance')}</AppText>
      <Segmented<ThemePreference>
        value={themePreference}
        onChange={setThemePreference}
        options={[
          { value: 'system', label: t('system') },
          { value: 'light', label: t('light') },
          { value: 'dark', label: t('dark') },
        ]}
      />

      <Card onPress={() => router.push('/history')}>
        <MenuRow icon="time-outline" title={t('history')} meta={String(historyCount)} />
      </Card>
      <Card onPress={() => router.push('/saved')}>
        <MenuRow icon="bookmark-outline" title={t('savedProducts')} meta={String(savedCount)} />
      </Card>
      <Card onPress={() => router.push('/pantry')}>
        <MenuRow icon="cube-outline" title={t('pantry')} meta={String(pantryCount)} />
      </Card>

      <InfoRow icon="camera-outline" title={t('cameraPermission')} body={t('cameraPermissionBody')} />
      <InfoRow icon="notifications-outline" title={t('notifications')} body={t('notificationsBody')} />
      <InfoRow icon="shield-checkmark-outline" title={t('privacy')} body={t('privacyBody')} />
      <InfoRow icon="library-outline" title={t('dataSources')} body={t('sourcesBody')} />
      <InfoRow icon="information-circle-outline" title={t('about')} body={t('aboutBody')} />

      <Card onPress={() => void exportData()}>
        <MenuRow icon="download-outline" title={t('exportData')} />
      </Card>
      <Card onPress={confirmDelete}>
        <MenuRow icon="trash-outline" title={t('deleteData')} danger />
      </Card>
      <Card onPress={replayOnboarding}>
        <MenuRow icon="sparkles-outline" title={t('showIntro')} />
      </Card>

      <Notice>{t('phaseFoot')}</Notice>
    </Screen>
  );
}

function AccountCard() {
  const t = useCopy();
  const colors = useColors();
  const [session, setSession] = useState<Session | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const canSubmit = emailValid && password.length >= 6 && !busy;

  useEffect(() => {
    void getSession().then(setSession);
    if (!supabase) {
      return;
    }
    const { data } = supabase.auth.onAuthStateChange((_event: string, next: Session | null) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  const friendlyError = (err: unknown) => {
    const message = err instanceof Error ? err.message : '';
    if (message.includes('Invalid login credentials')) {
      return t('authInvalidCreds');
    }
    if (message.includes('Email not confirmed')) {
      return t('authEmailNotConfirmed');
    }
    if (message.includes('already registered') || message.includes('already been registered')) {
      return t('authUserExists');
    }
    if (message.includes('Password')) {
      return t('authWeakPassword');
    }
    return t('authError');
  };

  const run = async (action: 'in' | 'up') => {
    if (!canSubmit) {
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = action === 'in' ? await signIn(email.trim(), password) : await signUp(email.trim(), password);
      if (result) {
        setSession(result);
        await syncNow();
      } else {
        // Supabase returns no session when email confirmation is required.
        setNotice(t('authCheckEmail'));
        setPassword('');
      }
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const doSignOut = async () => {
    await signOut();
    setSession(null);
  };

  return (
    <Card>
      <View style={styles.menuRow}>
        <Icon name="cloud-outline" color={colors.primary} />
        <View style={styles.flex}>
          <AppText variant="heading">{t('account')}</AppText>
          {session ? (
            <AppText variant="caption" tone="secondary">
              {t('signedInAs')} {session.user.email ?? ''}
            </AppText>
          ) : (
            <AppText variant="caption" tone="secondary">
              {supabaseConfigured ? t('accountBody') : t('authNotConfigured')}
            </AppText>
          )}
        </View>
      </View>
      {session ? (
        <View style={{ gap: 8 }}>
          <Button label={t('syncNow')} variant="secondary" onPress={() => void syncNow()} />
          <Button label={t('signOut')} variant="ghost" onPress={() => void doSignOut()} />
        </View>
      ) : supabaseConfigured ? (
        <View style={{ gap: 10 }}>
          <AuthInput
            placeholder={t('email')}
            value={email}
            onChange={(v) => {
              setEmail(v);
              setError(null);
            }}
            keyboard="email-address"
          />
          <AuthInput
            placeholder={t('password')}
            value={password}
            onChange={(v) => {
              setPassword(v);
              setError(null);
            }}
            secure
          />
          <AppText variant="caption" tone="muted">
            {t('authPasswordHint')}
          </AppText>
          {!emailValid && email.length > 0 ? (
            <AppText variant="caption" color="#8A4B32">
              {t('authEmailInvalid')}
            </AppText>
          ) : null}
          {password.length > 0 && password.length < 6 ? (
            <AppText variant="caption" color="#8A4B32">
              {t('authPasswordShort')}
            </AppText>
          ) : null}
          {error ? (
            <AppText variant="caption" color="#8A4B32">
              {error}
            </AppText>
          ) : null}
          {notice ? <Notice>{notice}</Notice> : null}
          <Button label={busy ? t('loading') : t('signIn')} onPress={() => void run('in')} />
          <Button label={t('signUp')} variant="secondary" onPress={() => void run('up')} />
          <AppText variant="caption" tone="muted" style={{ textAlign: 'center' }}>
            {t('authSyncNote')}
          </AppText>
        </View>
      ) : null}
    </Card>
  );
}

function AuthInput({ placeholder, value, onChange, keyboard, secure = false }: { placeholder: string; value: string; onChange: (v: string) => void; keyboard?: 'default' | 'email-address'; secure?: boolean }) {
  const colors = useColors();
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      placeholder={placeholder}
      placeholderTextColor={colors.textMuted}
      keyboardType={keyboard}
      secureTextEntry={secure}
      autoCapitalize="none"
      autoCorrect={false}
      style={{ minHeight: 48, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background, color: colors.text, paddingHorizontal: 14, fontSize: 15 }}
    />
  );
}

function MenuRow({ icon, title, meta, danger = false }: { icon: React.ComponentProps<typeof Icon>['name']; title: string; meta?: string; danger?: boolean }) {
  const colors = useColors();
  return (
    <View style={styles.menuRow}>
      <Icon name={icon} color={danger ? '#8A4B32' : colors.primary} />
      <AppText style={styles.flex}>{title}</AppText>
      {meta ? <AppText variant="caption" tone="secondary">{meta}</AppText> : null}
      <Icon name="chevron-forward" size={18} color={colors.textMuted} />
    </View>
  );
}

function InfoRow({ icon, title, body }: { icon: React.ComponentProps<typeof Icon>['name']; title: string; body: string }) {
  const colors = useColors();
  return (
    <Card>
      <View style={styles.menuRow}>
        <Icon name={icon} color={colors.textMuted} />
        <View style={styles.flex}>
          <AppText variant="label">{title}</AppText>
          <AppText variant="caption" tone="secondary">
            {body}
          </AppText>
        </View>
      </View>
    </Card>
  );
}

const styles = {
  row: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12 },
  avatar: { width: 52, height: 52, borderRadius: 18, alignItems: 'center' as const, justifyContent: 'center' as const },
  flex: { flex: 1 },
  menuRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, minHeight: 44 },
};
