import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { type ComponentRef, useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { ProductRow } from '@/components/products/ProductRow';
import { AppText, Button, Card, Icon, Screen, Skeleton } from '@/components/ui/core';
import { ScalePressable } from '@/components/ui/ScalePressable';
import { categories } from '@/data/categories';
import { useCopy } from '@/hooks/use-copy';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { searchProducts, type ProductHit } from '@/services/products/search';
import { useAppStore } from '@/store/use-app-store';
import { useColors } from '@/theme/ThemeProvider';
import { normalizeBarcode } from '@/utils/barcode';
import { formatCompactStamp } from '@/utils/dates';

export function ExploreScreen() {
  const t = useCopy();
  const colors = useColors();
  const reduced = useReducedMotion();
  const language = useAppStore((state) => state.language);
  const history = useAppStore((state) => state.history);
  const addRecentSearch = useAppStore((state) => state.addRecentSearch);
  const recentSearches = useAppStore((state) => state.recentSearches);
  const removeRecentSearch = useAppStore((state) => state.removeRecentSearch);
  const clearRecentSearches = useAppStore((state) => state.clearRecentSearches);

  const params = useLocalSearchParams<{ category?: string; q?: string }>();
  const [query, setQuery] = useState(typeof params.q === 'string' ? params.q : '');
  const [category, setCategory] = useState(typeof params.category === 'string' ? params.category : 'all');
  const [prevParamCategory, setPrevParamCategory] = useState(params.category);
  const [prevParamQ, setPrevParamQ] = useState(params.q);

  const [focused, setFocused] = useState(false);
  const [hits, setHits] = useState<ProductHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(1);
  const [refreshing, setRefreshing] = useState(false);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const focusAnim = useSharedValue(0);

  if (params.category !== prevParamCategory) {
    setPrevParamCategory(params.category);
    if (typeof params.category === 'string' && params.category.length > 0) {
      setCategory(params.category);
    }
  }

  if (params.q !== prevParamQ) {
    setPrevParamQ(params.q);
    if (typeof params.q === 'string') {
      setQuery(params.q);
    }
  }

  useEffect(() => {
    focusAnim.value = withTiming(focused ? 1 : 0, { duration: reduced ? 0 : 160 });
  }, [focusAnim, focused, reduced]);

  const searchBorderStyle = useAnimatedStyle(() => ({
    borderColor: interpolateColor(focusAnim.value, [0, 1], [colors.border, colors.primary]),
  }));

  const runSearch = useCallback(async (nextPage: number, replace: boolean) => {
    if (query.trim().length === 0 && category === 'all') {
      setHits([]);
      setHasMore(false);
      setError(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const result = await searchProducts(query, category, nextPage);
    setLoading(false);
    if ('error' in result) {
      setError(result.error === 'timeout' ? t('errorTimeout') : t('errorNetwork'));
      return;
    }
    setHits((current) => (replace ? result.hits : [...current, ...result.hits]));
    setHasMore(result.hasMore);
    setPage(nextPage);
  }, [query, category, t]);

  useEffect(() => {
    if (debounce.current) {
      clearTimeout(debounce.current);
    }
    if (query.trim().length === 0 && category === 'all') {
      return;
    }
    debounce.current = setTimeout(() => {
      void runSearch(1, true);
    }, 360);
    return () => {
      if (debounce.current) {
        clearTimeout(debounce.current);
      }
    };
  }, [category, query, runSearch]);

  const active = query.trim().length > 0 || category !== 'all';
  const barcodeMatch = normalizeBarcode(query.trim());

  const handleQueryChange = (next: string) => {
    setQuery(next);
    if (next.trim().length === 0 && category === 'all') {
      setHits([]);
      setHasMore(false);
      setError(null);
      setLoading(false);
    }
  };

  const handleCategoryPress = (nextCategory: string) => {
    setCategory(nextCategory);
    if (nextCategory === 'all' && query.trim().length === 0) {
      setHits([]);
      setHasMore(false);
      setError(null);
      setLoading(false);
    }
  };

  return (
    <Screen
      tab
      gap={16}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          tintColor={colors.primary}
          colors={[colors.primary]}
          onRefresh={() => {
            setRefreshing(true);
            void runSearch(1, true).finally(() => setRefreshing(false));
          }}
        />
      }
    >
      <View style={styles.headerRow}>
        <AppText variant="title" style={styles.flex}>
          {t('explore')}
        </AppText>
        {active && hits.length > 0 ? (
          <View style={[styles.countBadge, { backgroundColor: colors.sage }]}>
            <AppText variant="caption" color={colors.primary} style={styles.countText}>
              {hits.length} {t('resultsLabel')}
            </AppText>
          </View>
        ) : null}
      </View>

      <Animated.View style={[styles.searchBox, { backgroundColor: colors.card }, searchBorderStyle]}>
        <Pressable
          onPress={() => inputRef.current?.focus()}
          style={styles.searchIconWrap}
          accessibilityElementsHidden
        >
          <Icon name="search" size={19} color={colors.textMuted} />
        </Pressable>
        <TextInput
          ref={inputRef}
          value={query}
          onChangeText={handleQueryChange}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={t('searchPlaceholder')}
          placeholderTextColor={colors.textMuted}
          accessibilityLabel={t('searchProducts')}
          returnKeyType="search"
          onSubmitEditing={() => {
            const trimmed = query.trim();
            if (trimmed) {
              addRecentSearch(trimmed);
            }
            if (barcodeMatch) {
              Keyboard.dismiss();
              router.push({ pathname: '/product/[code]', params: { code: barcodeMatch } });
              return;
            }
            void runSearch(1, true);
          }}
          autoCorrect={false}
          style={[styles.input, { color: colors.text }]}
        />
        {query.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('clearSearch')}
            onPress={() => handleQueryChange('')}
            hitSlop={6}
            style={styles.clearBtn}
          >
            <Icon name="close-circle" size={18} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </Animated.View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipsScroll}
        contentContainerStyle={styles.chips}
      >
        <Chip label={t('allCategories')} selected={category === 'all'} onPress={() => handleCategoryPress('all')} />
        {categories.map((item) => (
          <Chip
            key={item.id}
            label={item[language]}
            selected={category === item.id}
            onPress={() => handleCategoryPress(item.id)}
          />
        ))}
      </ScrollView>

      {error ? (
        <View style={[styles.errorCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.errorRow}>
            <Icon name="cloud-offline-outline" size={20} color={colors.destructive} />
            <AppText variant="caption" tone="secondary" style={styles.flex}>
              {error}
            </AppText>
          </View>
          <Button label={t('retry')} variant="secondary" onPress={() => void runSearch(1, true)} />
        </View>
      ) : null}

      {!active ? (
        <View style={styles.idleStack}>
          {recentSearches.length > 0 ? (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <AppText variant="heading" style={styles.flex}>
                  {t('recentSearches')}
                </AppText>
                <Pressable accessibilityRole="button" onPress={clearRecentSearches} hitSlop={8}>
                  <AppText variant="label" color={colors.primary}>
                    {t('clearAll')}
                  </AppText>
                </Pressable>
              </View>
              <View style={styles.recentWrap}>
                {recentSearches.map((term) => (
                  <View
                    key={term}
                    style={[styles.recentChip, { backgroundColor: colors.card, borderColor: colors.border }]}
                  >
                    <Pressable accessibilityRole="button" onPress={() => setQuery(term)} style={styles.recentChipMain}>
                      <Icon name="time-outline" size={14} color={colors.textMuted} />
                      <AppText variant="caption">{term}</AppText>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${t('remove')} ${term}`}
                      onPress={() => removeRecentSearch(term)}
                      hitSlop={6}
                    >
                      <Icon name="close" size={14} color={colors.textMuted} />
                    </Pressable>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          <Card>
            <View style={styles.promptRow}>
              <View style={[styles.promptIcon, { backgroundColor: colors.sage }]}>
                <Icon name="compass-outline" size={22} color={colors.primary} />
              </View>
              <View style={styles.flex}>
                <AppText variant="productTitle">{t('exploreReadyTitle')}</AppText>
                <AppText variant="caption" tone="secondary">
                  {t('exploreReadyBody')}
                </AppText>
              </View>
            </View>
          </Card>

          {history.length > 0 ? (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <AppText variant="heading" style={styles.flex}>
                  {t('recentScansSection')}
                </AppText>
                <Pressable accessibilityRole="button" onPress={() => router.push('/history')} hitSlop={8}>
                  <AppText variant="label" color={colors.primary}>
                    {t('seeAll')}
                  </AppText>
                </Pressable>
              </View>
              <View style={styles.listGap}>
                {history.slice(0, 3).map((item) => (
                  <ProductRow
                    key={item.id}
                    code={item.code}
                    initialMeta={{ name: item.name, brand: item.brand, imageUrl: item.imageUrl }}
                    secondaryText={formatCompactStamp(item.scannedAt)}
                    onPress={() => router.push({ pathname: '/product/[code]', params: { code: item.code } })}
                  />
                ))}
              </View>
            </View>
          ) : null}
        </View>
      ) : (
        <View style={styles.listGap}>
          {barcodeMatch ? (
            <ScalePressable
              accessibilityRole="button"
              onPress={() => {
                Keyboard.dismiss();
                router.push({ pathname: '/product/[code]', params: { code: barcodeMatch } });
              }}
              style={[styles.barcodeJump, { backgroundColor: colors.sage }]}
            >
              <Icon name="barcode-outline" size={20} color={colors.primary} />
              <AppText variant="label" color={colors.primary} style={styles.flex}>
                {t('open')}: {barcodeMatch}
              </AppText>
              <Icon name="chevron-forward" size={18} color={colors.primary} />
            </ScalePressable>
          ) : null}

          {loading && hits.length === 0 ? (
            <View style={styles.listGap}>
              <Skeleton height={68} borderRadius={14} />
              <Skeleton height={68} borderRadius={14} />
              <Skeleton height={68} borderRadius={14} />
              <Skeleton height={68} borderRadius={14} />
            </View>
          ) : hits.length === 0 && !error ? (
            <Card>
              <View style={styles.emptyBox}>
                <Icon name="search-outline" size={24} color={colors.textMuted} />
                <AppText variant="productTitle">{t('noResults')}</AppText>
                <AppText variant="caption" tone="secondary" style={styles.center}>
                  {t('noResultsBody')}
                </AppText>
                <Button
                  label={t('clearFilters')}
                  variant="secondary"
                  onPress={() => {
                    handleQueryChange('');
                    handleCategoryPress('all');
                  }}
                />
              </View>
            </Card>
          ) : (
            <>
              {hits.map((hit) => (
                <ScalePressable
                  key={hit.code}
                  accessibilityRole="button"
                  accessibilityLabel={`${hit.name ?? t('unknownProduct')}, ${[hit.brand, hit.code].filter(Boolean).join(', ')}`}
                  onPress={() => {
                    if (query.trim()) {
                      addRecentSearch(query.trim());
                    }
                    router.push({ pathname: '/product/[code]', params: { code: hit.code } });
                  }}
                  style={[styles.hitCard, { backgroundColor: colors.card, borderColor: colors.border }]}
                >
                  <View style={[styles.hitImage, { backgroundColor: colors.sage, borderColor: colors.border }]}>
                    {hit.imageUrl ? (
                      <Image
                        source={{ uri: hit.imageUrl }}
                        style={styles.hitImageInner}
                        contentFit="contain"
                        transition={reduced ? 0 : 160}
                      />
                    ) : (
                      <Icon name="cube-outline" size={22} color={colors.textMuted} />
                    )}
                  </View>
                  <View style={styles.flex}>
                    <AppText variant="productTitle" numberOfLines={2}>
                      {hit.name ?? t('unknownProduct')}
                    </AppText>
                    <AppText variant="caption" tone="secondary" numberOfLines={1}>
                      {[hit.brand, hit.code].filter(Boolean).join(' · ')}
                    </AppText>
                  </View>
                  <Icon name="chevron-forward" size={18} color={colors.textMuted} />
                </ScalePressable>
              ))}
              {loading && hits.length > 0 ? (
                <Skeleton height={68} borderRadius={14} />
              ) : null}
              {hasMore && !loading ? (
                <Button label={t('loadMore')} variant="secondary" onPress={() => void runSearch(page + 1, false)} />
              ) : null}
            </>
          )}
        </View>
      )}
    </Screen>
  );
}

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const colors = useColors();
  return (
    <ScalePressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[
        styles.chip,
        { backgroundColor: selected ? colors.primaryButton : colors.sage },
      ]}
    >
      <AppText variant="label" color={selected ? colors.primaryButtonText : colors.text}>
        {label}
      </AppText>
    </ScalePressable>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  countBadge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  countText: {
    fontWeight: '600',
  },
  searchBox: {
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    paddingLeft: 12,
    paddingRight: 6,
    flexDirection: 'row',
    alignItems: 'center',
  },
  searchIconWrap: {
    paddingRight: 8,
    height: 44,
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    height: 46,
    fontSize: 15,
  },
  clearBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipsScroll: {
    marginHorizontal: -20,
  },
  chips: {
    gap: 8,
    paddingHorizontal: 20,
  },
  chip: {
    borderRadius: 19,
    height: 38,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  idleStack: {
    gap: 18,
  },
  section: {
    gap: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  recentWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  recentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: 1,
    paddingLeft: 10,
    paddingRight: 8,
    height: 36,
    gap: 6,
  },
  recentChipMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  promptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  promptIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  barcodeJump: {
    minHeight: 48,
    borderRadius: 14,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  listGap: {
    gap: 8,
  },
  emptyBox: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
  },
  center: {
    textAlign: 'center',
  },
  hitCard: {
    minHeight: 68,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  hitImage: {
    width: 48,
    height: 48,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hitImageInner: {
    width: '100%',
    height: '100%',
    backgroundColor: '#FFFFFF',
  },
  flex: {
    flex: 1,
  },
});
