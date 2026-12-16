import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { AppText, Button, Card, EmptyState, StackScreen } from '@/components/ui/core';
import { useCopy } from '@/hooks/use-copy';
import { useAppStore } from '@/store/use-app-store';
import { useColors } from '@/theme/ThemeProvider';
import { formatStamp } from '@/utils/dates';

export function SavedScreen() {
  const t = useCopy();
  const colors = useColors();
  const saved = useAppStore((state) => state.saved);
  const toggleSaved = useAppStore((state) => state.toggleSaved);

  return (
    <StackScreen title={t('savedProducts')}>
      <AppText variant="caption" tone="secondary">
        {t('savedIntro')}
      </AppText>
      {saved.length === 0 ? (
        <Card>
          <EmptyState icon="bookmark-outline" title={t('emptySavedTitle')} body={t('emptySavedBody')} />
          <Button label={t('scanProduct')} onPress={() => router.navigate('/(tabs)/scan')} />
        </Card>
      ) : (
        saved.map((item) => (
          <Card key={item.code} onPress={() => router.push({ pathname: '/product/[code]', params: { code: item.code } })}>
            <View style={styles.row}>
              <View style={styles.flex}>
                <AppText variant="heading">{item.code}</AppText>
                <AppText variant="caption" tone="secondary">
                  {formatStamp(item.savedAt)}
                </AppText>
              </View>
              <Pressable accessibilityRole="button" onPress={() => toggleSaved(item.code)} hitSlop={8}>
                <AppText variant="label" color={colors.primary}>
                  {t('remove')}
                </AppText>
              </Pressable>
            </View>
          </Card>
        ))
      )}
    </StackScreen>
  );
}

const styles = {
  row: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12 },
  flex: { flex: 1 },
};
