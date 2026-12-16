import { router } from 'expo-router';
import { Alert, Pressable, View } from 'react-native';

import { AppText, Button, Card, EmptyState, StackScreen } from '@/components/ui/core';
import { useCopy } from '@/hooks/use-copy';
import { useAppStore } from '@/store/use-app-store';
import { useColors } from '@/theme/ThemeProvider';
import { formatStamp } from '@/utils/dates';

export function HistoryScreen() {
  const t = useCopy();
  const colors = useColors();
  const history = useAppStore((state) => state.history);
  const removeHistory = useAppStore((state) => state.removeHistory);
  const clearHistory = useAppStore((state) => state.clearHistory);

  const confirmClear = () => {
    Alert.alert(t('clearHistoryTitle'), t('clearHistoryBody'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('clearHistory'), style: 'destructive', onPress: clearHistory },
    ]);
  };

  return (
    <StackScreen title={t('history')}>
      <AppText variant="caption" tone="secondary">
        {t('historyIntro')}
      </AppText>
      {history.length === 0 ? (
        <Card>
          <EmptyState icon="time-outline" title={t('historyEmptyTitle')} body={t('historyEmptyBody')} />
        </Card>
      ) : (
        history.map((item) => (
          <Card key={item.id} onPress={() => router.push({ pathname: '/product/[code]', params: { code: item.code } })}>
            <View style={styles.row}>
              <View style={styles.flex}>
                <AppText variant="heading">{item.code}</AppText>
                <AppText variant="caption" tone="secondary">
                  {item.method === 'manual-entry' ? t('manualEntryLabel') : t('scanBarcode')} · {formatStamp(item.scannedAt)}
                </AppText>
              </View>
              <Pressable accessibilityRole="button" onPress={() => removeHistory(item.id)} hitSlop={8}>
                <AppText variant="label" color={colors.primary}>
                  {t('remove')}
                </AppText>
              </Pressable>
            </View>
          </Card>
        ))
      )}
      {history.length > 0 ? <Button label={t('clearHistory')} variant="secondary" onPress={confirmClear} /> : null}
    </StackScreen>
  );
}

const styles = {
  row: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12 },
  flex: { flex: 1 },
};
