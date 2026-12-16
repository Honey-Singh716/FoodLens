import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Image } from 'expo-image';

import { AppText, Button, Card, EmptyState, Screen, Skeleton } from '@/components/ui/core';
import { useCopy } from '@/hooks/use-copy';
import { getProduct } from '@/services/products/repository';
import { useAppStore } from '@/store/use-app-store';
import { useColors } from '@/theme/ThemeProvider';
import type { ProductRecord } from '@/types/product';
import { pricePer100 } from '@/utils/quantity';

const fields = ['brand', 'quantity', 'ingredients', 'allergens', 'additives', 'nutrition', 'packaging'] as const;

export function CompareScreen() {
  const t = useCopy();
  const compare = useAppStore((state) => state.compare);
  const prices = useAppStore((state) => state.prices);
  const setPrice = useAppStore((state) => state.setPrice);
  const removeFromCompare = useAppStore((state) => state.removeFromCompare);
  const clearCompare = useAppStore((state) => state.clearCompare);

  return (
    <Screen tab>
      <AppText variant="title">{t('compare')}</AppText>
      <AppText tone="secondary">{t('compareIntro')}</AppText>
      {compare.length === 0 ? (
        <Card>
          <EmptyState icon="git-compare-outline" title={t('compareEmptyTitle')} body={t('compareEmptyBody')} />
          <Button label={t('scanProduct')} onPress={() => router.navigate('/(tabs)/scan')} />
        </Card>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.columns}>
          {compare.map((code) => (
            <CompareColumn
              key={code}
              code={code}
              price={prices[code] ?? ''}
              onPrice={(value) => setPrice(code, value.replace(/[^\d.]/g, '').slice(0, 12))}
              onRemove={() => removeFromCompare(code)}
            />
          ))}
        </ScrollView>
      )}
      {compare.length > 0 ? <Button label={t('clearCompare')} variant="secondary" onPress={clearCompare} /> : null}
    </Screen>
  );
}

function CompareColumn({
  code,
  price,
  onPrice,
  onRemove,
}: {
  code: string;
  price: string;
  onPrice: (value: string) => void;
  onRemove: () => void;
}) {
  const t = useCopy();
  const colors = useColors();
  const [product, setProduct] = useState<ProductRecord | null>(null);
  const [state, setState] = useState<'loading' | 'found' | 'missing'>('loading');

  useEffect(() => {
    let alive = true;
    void getProduct(code).then((result) => {
      if (!alive) {
        return;
      }
      if (result.status === 'found') {
        setProduct(result.product);
        setState('found');
      } else {
        setState('missing');
      }
    });
    return () => {
      alive = false;
    };
  }, [code]);

  const per100 = product ? pricePer100(price, product.quantity) : null;

  return (
    <View style={[styles.column, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <AppText variant="heading" numberOfLines={2}>
        {product?.name ?? code}
      </AppText>
      {state === 'loading' ? (
        <View style={{ gap: 8 }}>
          <Skeleton height={72} />
          <Skeleton width="70%" />
        </View>
      ) : product ? (
        <>
          {product.imageUrl ? (
            <Image source={{ uri: product.imageUrl }} style={styles.image} contentFit="contain" />
          ) : null}
          <AppText variant="caption" tone="secondary" numberOfLines={1}>
            {[product.brand, product.quantity].filter(Boolean).join(' · ') || t('notAvailable')}
          </AppText>
          {fields.map((field) => (
            <View key={field} style={styles.field}>
              <AppText variant="caption" tone="muted">
                {t(field)}
              </AppText>
              <AppText variant="caption" numberOfLines={3}>
                {fieldValue(field, product) ?? t('notAvailable')}
              </AppText>
            </View>
          ))}
        </>
      ) : (
        <AppText variant="caption" tone="secondary">
          {t('productNotLoaded')}
        </AppText>
      )}
      <AppText variant="caption" tone="muted">
        {t('yourPrice')}
      </AppText>
      <TextInput
        value={price}
        onChangeText={onPrice}
        keyboardType="decimal-pad"
        placeholder={t('priceHint')}
        placeholderTextColor={colors.textMuted}
        accessibilityLabel={t('yourPrice')}
        style={[styles.input, { color: colors.text, borderColor: colors.border }]}
      />
      <AppText variant="caption" tone="muted">
        {t('pricePer')}
      </AppText>
      <AppText variant="caption" tone="secondary">
        {per100 !== null ? `₹${per100.toFixed(2)} / 100 ${product?.quantity?.toLowerCase().includes('ml') ? 'ml' : 'g'}` : t('pricePerMissing')}
      </AppText>
      <Button label={t('removeFromCompare')} variant="ghost" onPress={onRemove} />
    </View>
  );
}

function fieldValue(field: (typeof fields)[number], product: ProductRecord): string | null {
  switch (field) {
    case 'brand':
      return product.brand;
    case 'quantity':
      return product.quantity;
    case 'ingredients':
      return product.ingredientsText;
    case 'allergens':
      return product.allergens.length ? product.allergens.join(', ') : null;
    case 'additives':
      return product.additives.length ? product.additives.join(', ') : null;
    case 'nutrition':
      return product.nutrition
        ? [
            product.nutrition.energyKcal !== null ? `${product.nutrition.energyKcal} kcal` : null,
            product.nutrition.proteins !== null ? `${product.nutrition.proteins} g protein` : null,
            product.nutrition.fat !== null ? `${product.nutrition.fat} g fat` : null,
          ]
            .filter(Boolean)
            .join(' · ') || null
        : null;
    case 'packaging':
      return product.packaging.length ? product.packaging.join(', ') : null;
  }
}

const styles = StyleSheet.create({
  columns: { gap: 12, paddingRight: 8 },
  column: { width: 240, borderRadius: 20, borderWidth: 1, padding: 14, gap: 8 },
  field: { gap: 2 },
  image: { height: 90, borderRadius: 12 },
  input: { minHeight: 44, borderWidth: 1, borderRadius: 12, paddingHorizontal: 10, fontSize: 15 },
});
