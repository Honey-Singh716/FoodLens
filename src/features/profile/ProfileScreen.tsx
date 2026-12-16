import { router } from 'expo-router';
import { Alert, Share, View } from 'react-native';

import { AppText, Card, Icon, Notice, Screen, Segmented } from '@/components/ui/core';
import { useCopy } from '@/hooks/use-copy';
import { useAppStore } from '@/store/use-app-store';
import { useColors } from '@/theme/ThemeProvider';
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
