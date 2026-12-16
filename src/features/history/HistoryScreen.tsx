import { router } from 'expo-router';
import { Alert, Pressable, StyleSheet } from 'react-native';

import { ProductRow } from '@/components/products/ProductRow';
import { AppText, Button, Card, EmptyState, Icon, StackScreen } from '@/components/ui/core';
import { useCopy } from '@/hooks/use-copy';
import { useAppStore } from '@/store/use-app-store';
import { useColors } from '@/theme/ThemeProvider';
import { formatCompactStamp } from '@/utils/dates';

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
          <ProductRow
            key={item.id}
            code={item.code}
            initialMeta={{ name: item.name, brand: item.brand, imageUrl: item.imageUrl }}
            secondaryText={`${item.method === 'manual-entry' ? t('manualEntryLabel') : t('scanBarcode')} · ${formatCompactStamp(item.scannedAt)}`}
            onPress={() => router.push({ pathname: '/product/[code]', params: { code: item.code } })}
            rightSlot={
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${t('remove')} ${item.name ?? item.code}`}
                onPress={() => removeHistory(item.id)}
                hitSlop={8}
                style={styles.removeBtn}
              >
                <Icon name="trash-outline" size={18} color={colors.textMuted} />
              </Pressable>
            }
          />
        ))
      )}
      {history.length > 0 ? <Button label={t('clearHistory')} variant="secondary" onPress={confirmClear} /> : null}
    </StackScreen>
  );
}

const styles = StyleSheet.create({
  removeBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
