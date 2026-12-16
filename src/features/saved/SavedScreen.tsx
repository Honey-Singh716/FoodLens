import { router } from 'expo-router';

import { ProductRow } from '@/components/products/ProductRow';
import { AppText, Button, Card, EmptyState, StackScreen } from '@/components/ui/core';
import { showToast } from '@/components/ui/Toast';
import { useCopy } from '@/hooks/use-copy';
import { useAppStore } from '@/store/use-app-store';
import { formatCompactStamp } from '@/utils/dates';

export function SavedScreen() {
  const t = useCopy();
  const saved = useAppStore((state) => state.saved);
  const toggleSaved = useAppStore((state) => state.toggleSaved);

  const handleToggle = (code: string) => {
    void toggleSaved(code).then((ok) => {
      if (!ok) {
        showToast(t('saveFailed'), 'error');
      }
    });
  };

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
          <ProductRow
            key={item.code}
            code={item.code}
            initialMeta={{ name: item.name, brand: item.brand, imageUrl: item.imageUrl }}
            secondaryText={formatCompactStamp(item.savedAt)}
            saved
            onToggleSaved={() => handleToggle(item.code)}
            onPress={() => router.push({ pathname: '/product/[code]', params: { code: item.code } })}
          />
        ))
      )}
    </StackScreen>
  );
}
