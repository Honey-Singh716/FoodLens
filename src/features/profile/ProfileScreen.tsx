import { useCameraPermissions } from 'expo-camera';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useCallback, useEffect, useState, type ComponentProps } from 'react';
import {
  Alert,
  AppState,
  Linking,
  Share,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { AppText, Button, Card, Icon, Notice, Screen, Sheet } from '@/components/ui/core';
import { ScalePressable } from '@/components/ui/ScalePressable';
import { showToast } from '@/components/ui/Toast';
import { useCopy } from '@/hooks/use-copy';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { cancelExpiryReminder, ensureNotificationPermission } from '@/services/notifications';
import {
  getUserDisplayName,
  getUserInitials,
  signIn,
  signOut,
  signUp,
  supabaseConfigured,
  syncNow,
  useAuthSession,
  useSyncStore,
} from '@/services/sync';
import { useAppStore } from '@/store/use-app-store';
import { useColors } from '@/theme/ThemeProvider';
import type { Language, ThemePreference } from '@/types/records';

type ActiveSheet =
  | null
  | 'language'
  | 'appearance'
  | 'camera'
  | 'notifications'
  | 'privacy'
  | 'sources'
  | 'about'
  | 'auth';

type IonName = ComponentProps<typeof Icon>['name'];

export function ProfileScreen() {
  const t = useCopy();
  const colors = useColors();
  const reduced = useReducedMotion();
  const { session, setSession } = useAuthSession();
  const syncStatus = useSyncStore((state) => state.status);

  const language = useAppStore((state) => state.language);
  const themePreference = useAppStore((state) => state.themePreference);
  const setLanguage = useAppStore((state) => state.setLanguage);
  const setThemePreference = useAppStore((state) => state.setThemePreference);
  const replayOnboarding = useAppStore((state) => state.replayOnboarding);
  const clearPersonalData = useAppStore((state) => state.clearPersonalData);
  const historyCount = useAppStore((state) => state.history.length);
  const savedCount = useAppStore((state) => state.saved.length);
  const pantry = useAppStore((state) => state.pantry);
  const pantryCount = pantry.length;

  const [activeSheet, setActiveSheet] = useState<ActiveSheet>(null);
  const [authMode, setAuthMode] = useState<'in' | 'up'>('in');

  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [notifStatus, setNotifStatus] = useState<'granted' | 'denied' | 'undetermined'>('undetermined');

  const refreshPermissions = useCallback(async () => {
    try {
      const perms = await Notifications.getPermissionsAsync();
      setNotifStatus(perms.granted ? 'granted' : perms.canAskAgain === false ? 'denied' : 'undetermined');
    } catch {
      setNotifStatus('undetermined');
    }
  }, []);

  useEffect(() => {
    let alive = true;
    const check = () => {
      void Notifications.getPermissionsAsync()
        .then((perms) => {
          if (alive) {
            setNotifStatus(perms.granted ? 'granted' : perms.canAskAgain === false ? 'denied' : 'undetermined');
          }
        })
        .catch(() => {
          if (alive) {
            setNotifStatus('undetermined');
          }
        });
    };
    check();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        check();
      }
    });
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);

  const syncSpin = useSharedValue(0);
  useEffect(() => {
    if (syncStatus === 'syncing' && !reduced) {
      syncSpin.value = 0;
      syncSpin.value = withRepeat(
        withTiming(360, { duration: 1000, easing: Easing.linear }),
        -1,
        false,
      );
    } else {
      cancelAnimation(syncSpin);
      syncSpin.value = 0;
    }
  }, [reduced, syncSpin, syncStatus]);

  const syncIconStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${syncSpin.value}deg` }],
  }));

  const handleSyncPress = async () => {
    if (syncStatus === 'syncing') {
      return;
    }
    const result = await syncNow();
    if (!result.ok) {
      if (result.reason === 'offline') {
        showToast(t('syncOffline'), 'error');
      } else if (result.reason === 'error') {
        showToast(t('syncFailed'), 'error');
      }
    } else {
      showToast(t('syncUpToDate'), 'success');
    }
  };

  const confirmSignOut = () => {
    Alert.alert(t('signOutConfirmTitle'), t('signOutConfirmBody'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('signOut'),
        onPress: () => {
          void signOut().then(() => {
            setSession(null);
          });
        },
      },
    ]);
  };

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
          pantry.forEach((item) => {
            void cancelExpiryReminder(item.id);
          });
          clearPersonalData();
          setActiveSheet(null);
          showToast(t('deleteDone'), 'info');
        },
      },
    ]);
  };

  const cameraStatusText = !cameraPermission
    ? t('cameraStatusPrompt')
    : cameraPermission.granted
      ? t('cameraStatusAllowed')
      : cameraPermission.canAskAgain
        ? t('cameraStatusPrompt')
        : t('cameraStatusDenied');

  const notificationsStatusText =
    notifStatus === 'granted' ? t('notificationsStatusAllowed') : t('notificationsStatusOff');

  const syncStatusLabel =
    syncStatus === 'syncing'
      ? t('syncSyncing')
      : syncStatus === 'synced'
        ? t('syncUpToDate')
        : syncStatus === 'offline'
          ? t('syncOffline')
          : syncStatus === 'error'
            ? t('syncFailed')
            : t('syncNotSynced');

  const syncStatusColor =
    syncStatus === 'error'
      ? colors.destructive
      : syncStatus === 'synced'
        ? colors.primary
        : colors.textSecondary;

  const initials = getUserInitials(session);
  const displayName = getUserDisplayName(session);
  const reminderEnabledCount = pantry.filter((item) => item.reminderEnabled && item.expiryDate).length;
  const appVersion = Constants.expoConfig?.version ?? '1.0.0';

  return (
    <Screen tab gap={20}>
      <AppText variant="title">{t('profile')}</AppText>

      <Card style={styles.accountCard}>
        {session ? (
          <>
            <View style={styles.accountHeader}>
              <View style={[styles.avatar, { backgroundColor: colors.accentSurface }]}>
                <AppText variant="heading" color={colors.primary}>
                  {initials || '•'}
                </AppText>
              </View>
              <View style={styles.accountMeta}>
                <AppText variant="heading" numberOfLines={1}>
                  {displayName ?? t('yourAccount')}
                </AppText>
                {session.user.email ? (
                  <AppText variant="caption" tone="secondary" numberOfLines={1}>
                    {session.user.email}
                  </AppText>
                ) : null}
                <View style={[styles.statusBadge, { backgroundColor: colors.accentSurface }]}>
                  <AppText variant="caption" color={colors.primary} style={styles.statusBadgeText}>
                    {t('signedInStatus')}
                  </AppText>
                </View>
              </View>
            </View>

            <View style={[styles.divider, { backgroundColor: colors.divider }]} />

            <View style={styles.syncRow}>
              <Animated.View style={syncStatus === 'syncing' ? syncIconStyle : undefined}>
                <Icon
                  name={
                    syncStatus === 'syncing'
                      ? 'sync-outline'
                      : syncStatus === 'offline'
                        ? 'cloud-offline-outline'
                        : syncStatus === 'synced'
                          ? 'cloud-done-outline'
                          : 'cloud-outline'
                  }
                  size={22}
                  color={syncStatus === 'error' ? colors.destructive : colors.textSecondary}
                />
              </Animated.View>
              <View style={styles.flex}>
                <AppText variant="productTitle">{t('cloudSync')}</AppText>
                <AppText variant="caption" color={syncStatusColor}>
                  {syncStatusLabel}
                </AppText>
              </View>
              <ScalePressable
                accessibilityRole="button"
                accessibilityLabel={t('syncNow')}
                accessibilityState={{ disabled: syncStatus === 'syncing' }}
                disabled={syncStatus === 'syncing'}
                hitSlop={5}
                onPress={() => void handleSyncPress()}
                style={[
                  styles.syncPill,
                  {
                    backgroundColor: colors.accentSurface,
                    opacity: syncStatus === 'syncing' ? 0.6 : 1,
                  },
                ]}
              >
                <AppText variant="label" color={colors.primary}>
                  {t('syncNow')}
                </AppText>
              </ScalePressable>
            </View>
          </>
        ) : (
          <>
            <View style={styles.accountHeader}>
              <View style={[styles.avatar, { backgroundColor: colors.sage }]}>
                <Icon name="person-outline" size={24} color={colors.primary} />
              </View>
              <View style={styles.accountMeta}>
                <AppText variant="heading">{t('guest')}</AppText>
                <AppText variant="caption" tone="secondary">
                  {t('guestStatusBody')}
                </AppText>
              </View>
            </View>

            <View style={[styles.divider, { backgroundColor: colors.divider }]} />

            {supabaseConfigured ? (
              <View style={styles.guestActions}>
                <Button
                  label={t('signIn')}
                  onPress={() => {
                    setAuthMode('in');
                    setActiveSheet('auth');
                  }}
                  style={styles.guestBtn}
                />
                <Button
                  label={t('signUp')}
                  variant="secondary"
                  onPress={() => {
                    setAuthMode('up');
                    setActiveSheet('auth');
                  }}
                  style={styles.guestBtn}
                />
              </View>
            ) : (
              <AppText variant="caption" tone="secondary">
                {t('authNotConfigured')}
              </AppText>
            )}
          </>
        )}
      </Card>

      <View style={[styles.statsCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <StatColumn
          label={t('history')}
          count={historyCount}
          onPress={() => router.push('/history')}
        />
        <View style={[styles.statDivider, { backgroundColor: colors.divider }]} />
        <StatColumn
          label={t('savedProducts')}
          count={savedCount}
          onPress={() => router.push('/saved')}
        />
        <View style={[styles.statDivider, { backgroundColor: colors.divider }]} />
        <StatColumn
          label={t('pantry')}
          count={pantryCount}
          onPress={() => router.push('/pantry')}
        />
      </View>

      <View style={styles.section}>
        <AppText variant="heading">{t('preferences')}</AppText>
        <View style={[styles.groupCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <SettingsRow
            icon="globe-outline"
            title={t('language')}
            subtitle={language === 'hi' ? t('hindi') : t('english')}
            onPress={() => setActiveSheet('language')}
          />
          <View style={[styles.rowDivider, { backgroundColor: colors.divider }]} />
          <SettingsRow
            icon="color-palette-outline"
            title={t('appearance')}
            subtitle={t(themePreference)}
            onPress={() => setActiveSheet('appearance')}
          />
        </View>
      </View>

      <View style={styles.section}>
        <AppText variant="heading">{t('appSettings')}</AppText>
        <View style={[styles.groupCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <SettingsRow
            icon="camera-outline"
            title={t('cameraPermission')}
            trailingText={cameraStatusText}
            onPress={() => setActiveSheet('camera')}
          />
          <View style={[styles.rowDivider, { backgroundColor: colors.divider }]} />
          <SettingsRow
            icon="notifications-outline"
            title={t('notifications')}
            trailingText={notificationsStatusText}
            onPress={() => setActiveSheet('notifications')}
          />
          <View style={[styles.rowDivider, { backgroundColor: colors.divider }]} />
          <SettingsRow
            icon="shield-checkmark-outline"
            title={t('privacy')}
            onPress={() => setActiveSheet('privacy')}
          />
        </View>
      </View>

      <View style={styles.section}>
        <AppText variant="heading">{t('more')}</AppText>
        <View style={[styles.groupCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <SettingsRow
            icon="book-outline"
            title={t('dataSources')}
            onPress={() => setActiveSheet('sources')}
          />
          <View style={[styles.rowDivider, { backgroundColor: colors.divider }]} />
          <SettingsRow
            icon="information-circle-outline"
            title={t('about')}
            onPress={() => setActiveSheet('about')}
          />
          <View style={[styles.rowDivider, { backgroundColor: colors.divider }]} />
          <SettingsRow
            icon="sparkles-outline"
            title={t('showIntro')}
            onPress={() => {
              replayOnboarding();
              router.replace('/onboarding');
            }}
          />
        </View>
      </View>

      {session ? (
        <Button label={t('signOut')} variant="ghost" onPress={confirmSignOut} />
      ) : null}

      <Sheet
        visible={activeSheet === 'language'}
        title={t('language')}
        onClose={() => setActiveSheet(null)}
      >
        <OptionRow<Language>
          label={t('english')}
          selected={language === 'en'}
          onSelect={() => {
            setLanguage('en');
            setActiveSheet(null);
          }}
        />
        <OptionRow<Language>
          label={t('hindi')}
          selected={language === 'hi'}
          onSelect={() => {
            setLanguage('hi');
            setActiveSheet(null);
          }}
        />
      </Sheet>

      <Sheet
        visible={activeSheet === 'appearance'}
        title={t('appearance')}
        onClose={() => setActiveSheet(null)}
      >
        <OptionRow<ThemePreference>
          label={t('system')}
          selected={themePreference === 'system'}
          onSelect={() => {
            setThemePreference('system');
            setActiveSheet(null);
          }}
        />
        <OptionRow<ThemePreference>
          label={t('light')}
          selected={themePreference === 'light'}
          onSelect={() => {
            setThemePreference('light');
            setActiveSheet(null);
          }}
        />
        <OptionRow<ThemePreference>
          label={t('dark')}
          selected={themePreference === 'dark'}
          onSelect={() => {
            setThemePreference('dark');
            setActiveSheet(null);
          }}
        />
      </Sheet>

      <Sheet
        visible={activeSheet === 'camera'}
        title={t('cameraPermission')}
        onClose={() => setActiveSheet(null)}
      >
        <View style={styles.sheetDetailRow}>
          <AppText variant="label" tone="secondary">
            {t('cameraPermission')}
          </AppText>
          <AppText variant="label" color={colors.primary}>
            {cameraStatusText}
          </AppText>
        </View>
        <AppText tone="secondary">{t('cameraPermissionBody')}</AppText>
        {cameraPermission?.granted ? (
          <Button label={t('openSettings')} variant="secondary" onPress={() => void Linking.openSettings()} />
        ) : cameraPermission && !cameraPermission.canAskAgain ? (
          <Button label={t('openSettings')} onPress={() => void Linking.openSettings()} />
        ) : (
          <Button
            label={t('allowCamera')}
            onPress={() => {
              void requestCameraPermission();
            }}
          />
        )}
      </Sheet>

      <Sheet
        visible={activeSheet === 'notifications'}
        title={t('notifications')}
        onClose={() => setActiveSheet(null)}
      >
        <View style={styles.sheetDetailRow}>
          <AppText variant="label" tone="secondary">
            {t('notifications')}
          </AppText>
          <AppText variant="label" color={colors.primary}>
            {notificationsStatusText}
          </AppText>
        </View>
        <AppText tone="secondary">{t('notificationsBody')}</AppText>
        <AppText variant="caption" tone="secondary">
          {t('notificationsActiveNote')} {reminderEnabledCount}
        </AppText>
        {notifStatus === 'granted' ? (
          <Button label={t('openSettings')} variant="secondary" onPress={() => void Linking.openSettings()} />
        ) : notifStatus === 'denied' ? (
          <Button label={t('openSettings')} onPress={() => void Linking.openSettings()} />
        ) : (
          <Button
            label={t('enableNotifications')}
            onPress={() => {
              void ensureNotificationPermission().then(() => refreshPermissions());
            }}
          />
        )}
      </Sheet>

      <Sheet
        visible={activeSheet === 'privacy'}
        title={t('privacy')}
        onClose={() => setActiveSheet(null)}
      >
        <AppText tone="secondary">{t('privacyBody')}</AppText>
        <Button
          label={t('exportData')}
          variant="secondary"
          icon="download-outline"
          onPress={() => void exportData()}
        />
        <Button
          label={t('deleteData')}
          variant="destructive"
          icon="trash-outline"
          onPress={confirmDelete}
        />
      </Sheet>

      <Sheet
        visible={activeSheet === 'sources'}
        title={t('dataSources')}
        onClose={() => setActiveSheet(null)}
      >
        <AppText tone="secondary">{t('sourcesBody')}</AppText>
        <Notice>{t('phaseFoot')}</Notice>
      </Sheet>

      <Sheet
        visible={activeSheet === 'about'}
        title={t('about')}
        onClose={() => setActiveSheet(null)}
      >
        <AppText tone="secondary">{t('aboutBody')}</AppText>
        <AppText variant="caption" tone="secondary">
          {t('appName')} v{appVersion}
        </AppText>
      </Sheet>

      <AuthSheet
        key={`${authMode}-${activeSheet === 'auth' ? 'open' : 'closed'}`}
        visible={activeSheet === 'auth'}
        initialMode={authMode}
        onClose={() => setActiveSheet(null)}
        onAuthenticated={(nextSession) => {
          setSession(nextSession);
          setActiveSheet(null);
        }}
      />
    </Screen>
  );
}

function StatColumn({ label, count, onPress }: { label: string; count: number; onPress: () => void }) {
  return (
    <ScalePressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${count}`}
      onPress={onPress}
      containerStyle={styles.flex}
      style={styles.statCol}
    >
      <AppText variant="caption" tone="secondary" numberOfLines={1} adjustsFontSizeToFit>
        {label}
      </AppText>
      <AppText variant="heading" style={styles.statCount}>
        {count}
      </AppText>
    </ScalePressable>
  );
}

function SettingsRow({
  icon,
  title,
  subtitle,
  trailingText,
  onPress,
}: {
  icon: IonName;
  title: string;
  subtitle?: string;
  trailingText?: string;
  onPress: () => void;
}) {
  const colors = useColors();
  return (
    <ScalePressable
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title}, ${subtitle}` : trailingText ? `${title}, ${trailingText}` : title}
      onPress={onPress}
      style={styles.settingsRow}
    >
      <Icon name={icon} size={21} color={colors.textSecondary} />
      <View style={styles.flex}>
        <AppText variant="productTitle">{title}</AppText>
        {subtitle ? (
          <AppText variant="caption" tone="secondary">
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {trailingText ? (
        <AppText variant="caption" tone="secondary" numberOfLines={1}>
          {trailingText}
        </AppText>
      ) : null}
      <Icon name="chevron-forward" size={18} color={colors.textMuted} />
    </ScalePressable>
  );
}

function OptionRow<T extends string>({
  label,
  selected,
  onSelect,
}: {
  label: string;
  selected: boolean;
  onSelect: (value?: T) => void;
}) {
  const colors = useColors();
  return (
    <ScalePressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={() => onSelect()}
      style={[
        styles.optionRow,
        {
          backgroundColor: selected ? colors.accentSurface : colors.elevatedSurface,
          borderColor: selected ? colors.primary : colors.border,
        },
      ]}
    >
      <AppText variant="productTitle" color={selected ? colors.primary : colors.text}>
        {label}
      </AppText>
      {selected ? <Icon name="checkmark" size={20} color={colors.primary} /> : null}
    </ScalePressable>
  );
}

function AuthSheet({
  visible,
  initialMode,
  onClose,
  onAuthenticated,
}: {
  visible: boolean;
  initialMode: 'in' | 'up';
  onClose: () => void;
  onAuthenticated: (session: NonNullable<Awaited<ReturnType<typeof signIn>>>) => void;
}) {
  const t = useCopy();
  const colors = useColors();
  const [mode, setMode] = useState<'in' | 'up'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const canSubmit = emailValid && password.length >= 6 && !busy;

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
        onAuthenticated(result);
        void syncNow();
      } else {
        setNotice(t('authCheckEmail'));
        setPassword('');
      }
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet visible={visible} title={mode === 'in' ? t('signIn') : t('signUp')} onClose={onClose}>
      <View style={styles.authForm}>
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
          <AppText variant="caption" color={colors.destructive}>
            {t('authEmailInvalid')}
          </AppText>
        ) : null}
        {password.length > 0 && password.length < 6 ? (
          <AppText variant="caption" color={colors.destructive}>
            {t('authPasswordShort')}
          </AppText>
        ) : null}
        {error ? (
          <AppText variant="caption" color={colors.destructive}>
            {error}
          </AppText>
        ) : null}
        {notice ? <Notice>{notice}</Notice> : null}
        <Button
          label={busy ? t('loading') : mode === 'in' ? t('signIn') : t('signUp')}
          disabled={!canSubmit}
          onPress={() => void run(mode)}
        />
        <Button
          label={mode === 'in' ? t('signUp') : t('signIn')}
          variant="secondary"
          disabled={busy}
          onPress={() => {
            setMode(mode === 'in' ? 'up' : 'in');
            setError(null);
            setNotice(null);
          }}
        />
        <AppText variant="caption" tone="muted" style={styles.authFootnote}>
          {t('authSyncNote')}
        </AppText>
      </View>
    </Sheet>
  );
}

function AuthInput({
  placeholder,
  value,
  onChange,
  keyboard,
  secure = false,
}: {
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
  keyboard?: 'default' | 'email-address';
  secure?: boolean;
}) {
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
      style={[
        styles.authInput,
        {
          borderColor: colors.border,
          backgroundColor: colors.background,
          color: colors.text,
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  accountCard: {
    padding: 16,
    gap: 14,
  },
  accountHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountMeta: {
    flex: 1,
    gap: 2,
    alignItems: 'flex-start',
  },
  statusBadge: {
    marginTop: 4,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  divider: {
    height: 1,
  },
  syncRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 40,
  },
  syncPill: {
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestActions: {
    flexDirection: 'row',
    gap: 10,
  },
  guestBtn: {
    flex: 1,
  },
  statsCard: {
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  statCol: {
    minHeight: 68,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 10,
  },
  statCount: {
    fontSize: 20,
    lineHeight: 24,
    fontWeight: '700',
  },
  statDivider: {
    width: 1,
    height: 36,
  },
  section: {
    gap: 10,
  },
  groupCard: {
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
  },
  settingsRow: {
    minHeight: 54,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rowDivider: {
    height: 1,
    marginLeft: 47,
  },
  sheetDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  optionRow: {
    minHeight: 52,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  authForm: {
    gap: 10,
  },
  authInput: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  authFootnote: {
    textAlign: 'center',
  },
  flex: {
    flex: 1,
  },
});
