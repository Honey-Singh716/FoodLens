import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { ProductRow } from '@/components/products/ProductRow';
import { AppText, Button, Card, Icon, Sheet, Skeleton, Screen } from '@/components/ui/core';
import { ScalePressable } from '@/components/ui/ScalePressable';
import { useCopy } from '@/hooks/use-copy';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { getProduct } from '@/services/products/repository';
import { useAppStore } from '@/store/use-app-store';
import { useColors } from '@/theme/ThemeProvider';
import type { ProductRecord } from '@/types/product';
import { pricePer100 } from '@/utils/quantity';

const fields = ['quantity', 'nutrition', 'allergens', 'ingredients', 'additives', 'packaging'] as const;

export function CompareScreen() {
  const t = useCopy();
  const colors = useColors();
  const compare = useAppStore((state) => state.compare);
  const saved = useAppStore((state) => state.saved);
  const history = useAppStore((state) => state.history);
  const prices = useAppStore((state) => state.prices);
  const setPrice = useAppStore((state) => state.setPrice);
  const addToCompare = useAppStore((state) => state.addToCompare);
  const removeFromCompare = useAppStore((state) => state.removeFromCompare);
  const clearCompare = useAppStore((state) => state.clearCompare);

  const [pickerOpen, setPickerOpen] = useState(false);

  const pickerCandidates = useMemo(() => {
    const seen = new Set<string>();
    const list: { code: string; name?: string | null; brand?: string | null; imageUrl?: string | null }[] = [];
    for (const item of saved) {
      if (!seen.has(item.code)) {
        seen.add(item.code);
        list.push(item);
      }
    }
    for (const item of history) {
      if (!seen.has(item.code)) {
        seen.add(item.code);
        list.push(item);
      }
    }
    return list.slice(0, 12);
  }, [history, saved]);

  return (
    <Screen tab gap={16}>
      <View style={styles.headerRow}>
        <AppText variant="title" style={styles.flex}>
          {t('compare')}
        </AppText>
        {compare.length > 0 ? (
          <Pressable accessibilityRole="button" onPress={clearCompare} hitSlop={8} style={styles.clearAction}>
            <AppText variant="label" color={colors.destructive}>
              {t('clearAll')}
            </AppText>
          </Pressable>
        ) : null}
      </View>

      <AppText variant="caption" tone="secondary">
        {compare.length === 0 ? t('compareSubtitleEmpty') : t('compareIntro')}
      </AppText>

      {compare.length === 0 ? (
        <Card style={styles.emptyCard}>
          <View style={[styles.emptyIcon, { backgroundColor: colors.sage }]}>
            <Icon name="git-compare-outline" size={24} color={colors.primary} />
          </View>
          <AppText variant="heading" style={styles.center}>
            {t('compareEmptyTitle')}
          </AppText>
          <AppText variant="caption" tone="secondary" style={styles.center}>
            {t('compareEmptyBody')}
          </AppText>
          <View style={styles.emptyActions}>
            <Button label={t('scanProduct')} icon="barcode-outline" onPress={() => router.navigate('/(tabs)/scan')} />
            {pickerCandidates.length > 0 ? (
              <Button
                label={t('pickSavedOrRecent')}
                variant="secondary"
                onPress={() => setPickerOpen(true)}
              />
            ) : null}
          </View>
        </Card>
      ) : (
        <>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.columnsScroll}
            contentContainerStyle={styles.columns}
          >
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

          {compare.length < 3 ? (
            <Button
              label={t('addToCompare')}
              variant="secondary"
              icon="add-outline"
              onPress={() => setPickerOpen(true)}
            />
          ) : null}
        </>
      )}

      <Sheet visible={pickerOpen} title={t('addToCompare')} onClose={() => setPickerOpen(false)}>
        {pickerCandidates.length === 0 ? (
          <AppText variant="caption" tone="secondary">
            {t('noSavedOrRecent')}
          </AppText>
        ) : (
          <ScrollView style={styles.pickerScroll} contentContainerStyle={styles.pickerList}>
            {pickerCandidates.map((item) => {
              const alreadyAdded = compare.includes(item.code);
              return (
                <ProductRow
                  key={item.code}
                  code={item.code}
                  initialMeta={item}
                  onPress={() => {
                    if (!alreadyAdded) {
                      addToCompare(item.code);
                    }
                    setPickerOpen(false);
                  }}
                  rightSlot={
                    alreadyAdded ? (
                      <View style={[styles.addedPill, { backgroundColor: colors.accentSurface }]}>
                        <AppText variant="caption" color={colors.primary} style={styles.addedPillText}>
                          {t('addedLabel')}
                        </AppText>
                      </View>
                    ) : (
                      <Icon name="add-circle-outline" size={22} color={colors.primary} />
                    )
                  }
                />
              );
            })}
          </ScrollView>
        )}
        <Button
          label={t('scanProduct')}
          icon="barcode-outline"
          onPress={() => {
            setPickerOpen(false);
            router.navigate('/(tabs)/scan');
          }}
        />
      </Sheet>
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
  const reduced = useReducedMotion();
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
  const displayName = product?.name ?? t('unknownProduct');
  const subtitle = product?.name
    ? [product.brand, product.quantity].filter(Boolean).join(' · ') || code
    : [code, product?.brand].filter(Boolean).join(' · ');

  return (
    <View style={[styles.column, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.colHeader}>
        <ScalePressable
          accessibilityRole="button"
          accessibilityLabel={`${displayName}, ${t('viewDetails')}`}
          onPress={() => router.push({ pathname: '/product/[code]', params: { code } })}
          containerStyle={styles.flex}
          style={styles.colHeaderMain}
        >
          <View style={[styles.thumb, { backgroundColor: colors.sage, borderColor: colors.border }]}>
            {state === 'loading' ? (
              <Skeleton height={48} width={48} borderRadius={10} />
            ) : product?.imageUrl ? (
              <Image
                source={{ uri: product.imageUrl }}
                style={styles.thumbImg}
                contentFit="contain"
                transition={reduced ? 0 : 160}
              />
            ) : (
              <Icon name="cube-outline" size={22} color={colors.textMuted} />
            )}
          </View>
          <View style={styles.flex}>
            {state === 'loading' ? (
              <View style={{ gap: 6 }}>
                <Skeleton height={16} width="80%" />
                <Skeleton height={12} width="55%" />
              </View>
            ) : (
              <>
                <AppText variant="productTitle" numberOfLines={2}>
                  {displayName}
                </AppText>
                <AppText variant="caption" tone="secondary" numberOfLines={1}>
                  {subtitle}
                </AppText>
              </>
            )}
          </View>
        </ScalePressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t('removeFromCompare')} ${displayName}`}
          onPress={onRemove}
          hitSlop={6}
          style={styles.removeIconBtn}
        >
          <Icon name="close" size={18} color={colors.textMuted} />
        </Pressable>
      </View>

      <View style={[styles.divider, { backgroundColor: colors.divider }]} />

      {state === 'loading' ? (
        <View style={styles.loadingFields}>
          <Skeleton height={14} width="60%" />
          <Skeleton height={14} width="90%" />
          <Skeleton height={14} width="75%" />
          <Skeleton height={14} width="85%" />
        </View>
      ) : product ? (
        <View style={styles.fieldsWrap}>
          {fields.map((field, index) => (
            <View key={field}>
              <View style={styles.field}>
                <AppText variant="caption" tone="muted">
                  {t(field)}
                </AppText>
                <AppText variant="caption" numberOfLines={field === 'ingredients' ? 3 : 2}>
                  {fieldValue(field, product) ?? t('notAvailable')}
                </AppText>
              </View>
              {index < fields.length - 1 ? (
                <View style={[styles.fieldDivider, { backgroundColor: colors.divider }]} />
              ) : null}
            </View>
          ))}
        </View>
      ) : (
        <AppText variant="caption" tone="secondary">
          {t('productNotLoaded')}
        </AppText>
      )}

      <View style={[styles.divider, { backgroundColor: colors.divider }]} />

      <View style={styles.priceBox}>
        <AppText variant="label" tone="secondary">
          {t('yourPrice')}
        </AppText>
        <TextInput
          value={price}
          onChangeText={onPrice}
          keyboardType="decimal-pad"
          placeholder={t('priceHint')}
          placeholderTextColor={colors.textMuted}
          accessibilityLabel={t('yourPrice')}
          style={[
            styles.input,
            {
              color: colors.text,
              borderColor: colors.border,
              backgroundColor: colors.background,
            },
          ]}
        />
        <View style={[styles.unitPill, { backgroundColor: colors.elevatedSurface }]}>
          <AppText variant="caption" tone="muted">
            {t('pricePer')}
          </AppText>
          <AppText variant="label" color={per100 !== null ? colors.primary : colors.textSecondary}>
            {per100 !== null
              ? `₹${per100.toFixed(2)} / 100 ${product?.quantity?.toLowerCase().includes('ml') ? 'ml' : 'g'}`
              : t('pricePerMissing')}
          </AppText>
        </View>
      </View>
    </View>
  );
}

function fieldValue(field: (typeof fields)[number], product: ProductRecord): string | null {
  switch (field) {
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
            product.nutrition.sugars !== null ? `${product.nutrition.sugars} g sugars` : null,
          ]
            .filter(Boolean)
            .join(' · ') || null
        : null;
    case 'packaging':
      return product.packaging.length ? product.packaging.join(', ') : null;
  }
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  clearAction: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: 20,
    gap: 10,
  },
  emptyIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyActions: {
    width: '100%',
    gap: 10,
    marginTop: 6,
  },
  center: {
    textAlign: 'center',
  },
  columnsScroll: {
    marginHorizontal: -20,
  },
  columns: {
    gap: 12,
    paddingHorizontal: 20,
  },
  column: {
    width: 272,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  colHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  colHeaderMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
    backgroundColor: '#FFFFFF',
  },
  removeIconBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -4,
    marginRight: -6,
  },
  divider: {
    height: 1,
  },
  loadingFields: {
    gap: 12,
    paddingVertical: 8,
  },
  fieldsWrap: {
    gap: 8,
  },
  field: {
    gap: 2,
  },
  fieldDivider: {
    height: StyleSheet.hairlineWidth,
    marginTop: 8,
  },
  priceBox: {
    gap: 8,
  },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    fontSize: 15,
  },
  unitPill: {
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 2,
  },
  pickerScroll: {
    maxHeight: 340,
  },
  pickerList: {
    gap: 8,
  },
  addedPill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  addedPillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  flex: {
    flex: 1,
  },
});
