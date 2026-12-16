import { Image } from 'expo-image';
import { router } from 'expo-router';
import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import {
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { LogoMark } from '@/components/brand/LogoMark';
import { ProductRow } from '@/components/products/ProductRow';
import { AnimatedEntrance } from '@/components/ui/AnimatedEntrance';
import { AppText, Card, Icon, Screen, Skeleton } from '@/components/ui/core';
import { ScalePressable } from '@/components/ui/ScalePressable';
import { showToast } from '@/components/ui/Toast';
import { categories } from '@/data/categories';
import { useCopy } from '@/hooks/use-copy';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { searchProducts, type ProductHit } from '@/services/products/search';
import { getUserInitials, useAuthSession } from '@/services/sync';
import { useAppStore } from '@/store/use-app-store';
import { useColors } from '@/theme/ThemeProvider';
import { normalizeBarcode } from '@/utils/barcode';
import { daysUntil, formatCompactStamp } from '@/utils/dates';

export function HomeScreen() {
  const t = useCopy();
  const colors = useColors();
  const reduced = useReducedMotion();
  const { session } = useAuthSession();

  const language = useAppStore((state) => state.language);
  const history = useAppStore((state) => state.history);
  const saved = useAppStore((state) => state.saved);
  const pantry = useAppStore((state) => state.pantry);
  const recentSearches = useAppStore((state) => state.recentSearches);
  const toggleSaved = useAppStore((state) => state.toggleSaved);
  const addRecentSearch = useAppStore((state) => state.addRecentSearch);
  const removeRecentSearch = useAppStore((state) => state.removeRecentSearch);

  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchHits, setSearchHits] = useState<ProductHit[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);
  const searchInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const focusAnim = useSharedValue(0);

  useEffect(() => {
    focusAnim.value = withTiming(searchFocused ? 1 : 0, { duration: reduced ? 0 : 160 });
  }, [focusAnim, reduced, searchFocused]);

  const searchBorderStyle = useAnimatedStyle(() => ({
    borderColor: interpolateColor(focusAnim.value, [0, 1], [colors.border, colors.primary]),
  }));

  useEffect(() => {
    if (searchDebounceRef.current) {
      clearTimeout(searchDebounceRef.current);
    }
    const trimmed = query.trim();
    if (!trimmed) {
      return;
    }
    let alive = true;
    searchDebounceRef.current = setTimeout(() => {
      setSearchLoading(true);
      setSearchError(null);
      void searchProducts(trimmed, 'all', 1).then((result) => {
        if (!alive) {
          return;
        }
        setSearchLoading(false);
        if ('error' in result) {
          setSearchError(result.error === 'timeout' ? t('errorTimeout') : t('errorNetwork'));
          setSearchHits([]);
          return;
        }
        setSearchHits(result.hits.slice(0, 5));
      });
    }, 350);
    return () => {
      alive = false;
      if (searchDebounceRef.current) {
        clearTimeout(searchDebounceRef.current);
      }
    };
  }, [query, t]);

  const handleQueryChange = (next: string) => {
    setQuery(next);
    if (!next.trim()) {
      setSearchHits([]);
      setSearchError(null);
      setSearchLoading(false);
    } else {
      setSearchLoading(true);
      setSearchError(null);
    }
  };

  const upcoming = useMemo(
    () =>
      pantry.filter((item) => {
        if (!item.expiryDate) {
          return false;
        }
        const days = daysUntil(item.expiryDate);
        return days !== null && days <= 14;
      }),
    [pantry],
  );

  const initials = getUserInitials(session);
  const trimmedQuery = query.trim();
  const barcodeMatch = normalizeBarcode(trimmedQuery);
  const showSearchPanel = searchFocused || trimmedQuery.length > 0;

  const matchingLocalProducts = useMemo(() => {
    if (!trimmedQuery) {
      return [];
    }
    const needle = trimmedQuery.toLowerCase();
    const seen = new Set<string>();
    const combined = [
      ...history.map((h) => ({ code: h.code, name: h.name, brand: h.brand, imageUrl: h.imageUrl })),
      ...saved.map((s) => ({ code: s.code, name: s.name, brand: s.brand, imageUrl: s.imageUrl })),
    ];
    return combined
      .filter((item) => {
        if (seen.has(item.code)) {
          return false;
        }
        const matches =
          item.code.includes(needle) ||
          (item.name?.toLowerCase().includes(needle) ?? false) ||
          (item.brand?.toLowerCase().includes(needle) ?? false);
        if (matches) {
          seen.add(item.code);
        }
        return matches;
      })
      .slice(0, 3);
  }, [history, saved, trimmedQuery]);

  const handleSearchSubmit = () => {
    const trimmed = query.trim();
    if (!trimmed) {
      return;
    }
    addRecentSearch(trimmed);
    if (barcodeMatch) {
      Keyboard.dismiss();
      router.push({ pathname: '/product/[code]', params: { code: barcodeMatch } });
      return;
    }
    setSearchLoading(true);
    setSearchError(null);
    void searchProducts(trimmed, 'all', 1).then((result) => {
      setSearchLoading(false);
      if ('error' in result) {
        setSearchError(result.error === 'timeout' ? t('errorTimeout') : t('errorNetwork'));
        return;
      }
      setSearchHits(result.hits.slice(0, 5));
    });
  };

  const handleToggleSaved = (code: string) => {
    const entry = saved.find((s) => s.code === code);
    void toggleSaved(code, entry ? { name: entry.name, brand: entry.brand, imageUrl: entry.imageUrl } : undefined).then(
      (ok) => {
        if (!ok) {
          showToast(t('saveFailed'), 'error');
        }
      },
    );
  };

  const pantryCountLabel =
    pantry.length === 1
      ? `1 ${t('itemSingular')}`
      : `${pantry.length} ${t('itemsPlural')}`;

  return (
    <Screen tab gap={18}>
      <AnimatedEntrance distance={8} duration={260}>
        <View style={styles.headerRow}>
          <View style={styles.brandGroup}>
            <LogoMark size={26} bare />
            <AppText variant="title" style={styles.wordmark}>
              {t('appName')}
            </AppText>
          </View>
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel={t('openProfile')}
            hitSlop={4}
            onPress={() => router.navigate('/(tabs)/profile')}
            style={[
              styles.avatar,
              {
                backgroundColor: session ? colors.accentSurface : colors.sage,
              },
            ]}
          >
            {session ? (
              <AppText variant="label" color={colors.primary} style={styles.avatarInitials}>
                {initials || '•'}
              </AppText>
            ) : (
              <Icon name="person-outline" size={20} color={colors.primary} />
            )}
          </ScalePressable>
        </View>
      </AnimatedEntrance>

      <AnimatedEntrance delay={40} distance={8} duration={260}>
        <Animated.View
          style={[
            styles.searchBar,
            { backgroundColor: colors.card },
            searchBorderStyle,
          ]}
        >
          <Pressable
            onPress={() => searchInputRef.current?.focus()}
            style={styles.searchIconWrap}
            accessibilityElementsHidden
          >
            <Icon name="search" size={19} color={colors.textMuted} />
          </Pressable>
          <TextInput
            ref={searchInputRef}
            value={query}
            onChangeText={handleQueryChange}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            onSubmitEditing={handleSearchSubmit}
            placeholder={t('searchProducts')}
            placeholderTextColor={colors.textMuted}
            accessibilityLabel={t('searchProducts')}
            returnKeyType="search"
            autoCorrect={false}
            style={[styles.searchInput, { color: colors.text }]}
          />
          {query.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('clearSearch')}
              onPress={() => {
                setQuery('');
                setSearchHits([]);
                setSearchError(null);
              }}
              hitSlop={6}
              style={styles.clearButton}
            >
              <Icon name="close-circle" size={18} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </Animated.View>
      </AnimatedEntrance>

      {showSearchPanel ? (
        <View style={[styles.searchPanel, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {trimmedQuery.length === 0 ? (
            <View style={styles.searchPanelSection}>
              {recentSearches.length > 0 ? (
                <View style={styles.recentBlock}>
                  <AppText variant="label" tone="secondary">
                    {t('recentSearches')}
                  </AppText>
                  <View style={styles.recentChips}>
                    {recentSearches.map((term) => (
                      <View
                        key={term}
                        style={[styles.recentChip, { backgroundColor: colors.elevatedSurface, borderColor: colors.border }]}
                      >
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => setQuery(term)}
                          style={styles.recentChipTap}
                        >
                          <Icon name="time-outline" size={14} color={colors.textMuted} />
                          <AppText variant="caption">{term}</AppText>
                        </Pressable>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`${t('remove')} ${term}`}
                          onPress={() => removeRecentSearch(term)}
                          hitSlop={8}
                        >
                          <Icon name="close" size={14} color={colors.textMuted} />
                        </Pressable>
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}
              {history.length > 0 ? (
                <View style={styles.recentBlock}>
                  <AppText variant="label" tone="secondary">
                    {t('recentlyScanned')}
                  </AppText>
                  {history.slice(0, 2).map((item) => (
                    <ProductRow
                      key={item.id}
                      code={item.code}
                      initialMeta={{ name: item.name, brand: item.brand, imageUrl: item.imageUrl }}
                      secondaryText={formatCompactStamp(item.scannedAt)}
                      onPress={() => {
                        Keyboard.dismiss();
                        router.push({ pathname: '/product/[code]', params: { code: item.code } });
                      }}
                    />
                  ))}
                </View>
              ) : null}
            </View>
          ) : (
            <View style={styles.searchPanelSection}>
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

              {matchingLocalProducts.map((item) => (
                <ProductRow
                  key={`local-${item.code}`}
                  code={item.code}
                  initialMeta={item}
                  onPress={() => {
                    Keyboard.dismiss();
                    router.push({ pathname: '/product/[code]', params: { code: item.code } });
                  }}
                />
              ))}

              {searchLoading ? (
                <View style={styles.loadingStack}>
                  <Skeleton height={62} borderRadius={12} />
                  <Skeleton height={62} borderRadius={12} />
                </View>
              ) : searchError ? (
                <AppText variant="caption" tone="secondary">
                  {searchError}
                </AppText>
              ) : searchHits.length > 0 ? (
                <View style={styles.hitsStack}>
                  {searchHits.map((hit) => (
                    <ScalePressable
                      key={hit.code}
                      accessibilityRole="button"
                      onPress={() => {
                        addRecentSearch(trimmedQuery);
                        Keyboard.dismiss();
                        router.push({ pathname: '/product/[code]', params: { code: hit.code } });
                      }}
                      style={[styles.hitRow, { borderColor: colors.border }]}
                    >
                      <View style={[styles.hitThumb, { backgroundColor: colors.sage }]}>
                        {hit.imageUrl ? (
                          <Image source={{ uri: hit.imageUrl }} style={styles.hitThumbImg} contentFit="contain" />
                        ) : (
                          <Icon name="cube-outline" size={20} color={colors.textMuted} />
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
                </View>
              ) : !barcodeMatch && matchingLocalProducts.length === 0 ? (
                <AppText variant="caption" tone="secondary">
                  {t('noResults')}
                </AppText>
              ) : null}

              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  addRecentSearch(trimmedQuery);
                  Keyboard.dismiss();
                  router.navigate({ pathname: '/(tabs)/explore', params: { q: trimmedQuery } });
                }}
                style={styles.exploreLink}
              >
                <AppText variant="label" color={colors.primary}>
                  {t('viewAllInExplore')}
                </AppText>
                <Icon name="arrow-forward" size={15} color={colors.primary} />
              </Pressable>
            </View>
          )}
        </View>
      ) : null}

      <AnimatedEntrance delay={80} distance={8} duration={260}>
        <View style={styles.scanSection}>
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel={t('scanProduct')}
            onPress={() => router.navigate('/(tabs)/scan')}
            rippleColor="rgba(255,255,255,0.18)"
            style={[styles.scanButton, { backgroundColor: colors.primaryButton }]}
          >
            <Icon name="barcode-outline" size={24} color={colors.primaryButtonText} />
            <AppText variant="heading" color={colors.primaryButtonText} style={styles.scanButtonLabel}>
              {t('scanProduct')}
            </AppText>
          </ScalePressable>

          <View style={styles.secondaryActions}>
            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel={t('manualEntry')}
              onPress={() => router.navigate({ pathname: '/(tabs)/scan', params: { intent: 'manual' } })}
              containerStyle={styles.flex}
              style={styles.secondaryAction}
            >
              <Icon name="keypad-outline" size={19} color={colors.primary} />
              <AppText variant="label" color={colors.text} numberOfLines={1}>
                {t('manualEntry')}
              </AppText>
            </ScalePressable>

            <View style={[styles.verticalDivider, { backgroundColor: colors.divider }]} />

            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel={t('scanLabel')}
              onPress={() => router.navigate({ pathname: '/(tabs)/scan', params: { intent: 'label' } })}
              containerStyle={styles.flex}
              style={styles.secondaryAction}
            >
              <Icon name="document-text-outline" size={19} color={colors.primary} />
              <AppText variant="label" color={colors.text} numberOfLines={1}>
                {t('scanLabel')}
              </AppText>
            </ScalePressable>
          </View>
        </View>
      </AnimatedEntrance>

      <View style={styles.section}>
        <SectionTitle
          title={t('recentlyScanned')}
          action={history.length > 0 ? t('seeAll') : undefined}
          onAction={() => router.push('/history')}
        />
        {history.length === 0 ? (
          <Card>
            <View style={styles.compactEmpty}>
              <Icon name="time-outline" size={20} color={colors.textMuted} />
              <AppText variant="caption" tone="secondary" style={styles.flex}>
                {t('emptyRecentCompact')}
              </AppText>
            </View>
          </Card>
        ) : (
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
        )}
      </View>

      <View style={styles.section}>
        <SectionTitle
          title={t('savedProducts')}
          action={saved.length > 0 ? t('viewAll') : undefined}
          onAction={() => router.push('/saved')}
        />
        {saved.length === 0 ? (
          <Card>
            <View style={styles.compactEmpty}>
              <Icon name="bookmark-outline" size={20} color={colors.textMuted} />
              <AppText variant="caption" tone="secondary" style={styles.flex}>
                {t('emptySavedCompact')}
              </AppText>
            </View>
          </Card>
        ) : (
          <View style={styles.listGap}>
            {saved.slice(0, 2).map((item) => (
              <ProductRow
                key={item.code}
                code={item.code}
                initialMeta={{ name: item.name, brand: item.brand, imageUrl: item.imageUrl }}
                saved
                onToggleSaved={() => handleToggleSaved(item.code)}
                onPress={() => router.push({ pathname: '/product/[code]', params: { code: item.code } })}
              />
            ))}
          </View>
        )}
      </View>

      <View style={styles.section}>
        <AppText variant="heading">{t('categories')}</AppText>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.categoriesScroll}
          contentContainerStyle={styles.categoriesContent}
        >
          {categories.map((category) => (
            <ScalePressable
              key={category.id}
              accessibilityRole="button"
              accessibilityLabel={category[language]}
              onPress={() => router.navigate({ pathname: '/(tabs)/explore', params: { category: category.id } })}
              style={[styles.categoryChip, { backgroundColor: colors.sage }]}
            >
              <AppText variant="label" color={colors.text}>
                {category[language]}
              </AppText>
            </ScalePressable>
          ))}
        </ScrollView>
      </View>

      <View style={styles.section}>
        <Card onPress={() => router.push('/pantry')} accessibilityLabel={t('pantry')}>
          <View style={styles.utilityRow}>
            <Icon name="cube-outline" size={22} color={colors.textSecondary} />
            <View style={styles.flex}>
              <AppText variant="productTitle">{t('pantry')}</AppText>
              <AppText variant="caption" tone="secondary">
                {pantryCountLabel}
              </AppText>
            </View>
            <Icon name="chevron-forward" size={18} color={colors.textMuted} />
          </View>
        </Card>

        {upcoming.length === 0 ? (
          <Card onPress={() => router.push('/pantry')} accessibilityLabel={t('expiryReminders')}>
            <View style={styles.utilityRow}>
              <Icon name="notifications-outline" size={22} color={colors.textSecondary} />
              <View style={styles.flex}>
                <AppText variant="productTitle">{t('expiryReminders')}</AppText>
                <AppText variant="caption" tone="secondary">
                  {t('emptyExpiryCompact')}
                </AppText>
              </View>
            </View>
          </Card>
        ) : (
          <View style={styles.listGap}>
            <SectionTitle
              title={t('expiryReminders')}
              action={t('seeAll')}
              onAction={() => router.push('/pantry')}
            />
            {upcoming.slice(0, 2).map((item) => {
              const days = item.expiryDate ? daysUntil(item.expiryDate) : null;
              const meta =
                days !== null && days < 0
                  ? `${t('expiredOn')} · ${item.expiryDate}`
                  : `${t('expiryIn')} · ${item.expiryDate}`;
              return (
                <ProductRow
                  key={item.id}
                  code={item.code}
                  initialMeta={{ name: item.name, brand: item.brand, imageUrl: item.imageUrl }}
                  secondaryText={meta}
                  onPress={() => router.push('/pantry')}
                />
              );
            })}
          </View>
        )}
      </View>
    </Screen>
  );
}

function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  const colors = useColors();
  return (
    <View style={styles.sectionHeader}>
      <AppText variant="heading" style={styles.flex}>
        {title}
      </AppText>
      {action && onAction ? (
        <Pressable accessibilityRole="button" onPress={onAction} hitSlop={10} style={styles.sectionAction}>
          <AppText variant="label" color={colors.primary}>
            {action}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  wordmark: {
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontSize: 14,
    fontWeight: '700',
  },
  searchBar: {
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 12,
    paddingRight: 6,
  },
  searchIconWrap: {
    paddingRight: 8,
    height: 44,
    justifyContent: 'center',
  },
  searchInput: {
    flex: 1,
    height: 46,
    fontSize: 15,
  },
  clearButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchPanel: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
  },
  searchPanelSection: {
    gap: 10,
  },
  recentBlock: {
    gap: 8,
  },
  recentChips: {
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
  recentChipTap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  barcodeJump: {
    minHeight: 48,
    borderRadius: 12,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  loadingStack: {
    gap: 8,
  },
  hitsStack: {
    gap: 8,
  },
  hitRow: {
    minHeight: 62,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  hitThumb: {
    width: 44,
    height: 44,
    borderRadius: 8,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hitThumbImg: {
    width: '100%',
    height: '100%',
    backgroundColor: '#FFFFFF',
  },
  exploreLink: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  scanSection: {
    gap: 10,
  },
  scanButton: {
    height: 56,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  scanButtonLabel: {
    fontSize: 16.5,
    fontWeight: '600',
  },
  secondaryActions: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
  },
  secondaryAction: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 12,
    paddingHorizontal: 8,
  },
  verticalDivider: {
    width: 1,
    height: 22,
  },
  section: {
    gap: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  sectionAction: {
    minHeight: 32,
    justifyContent: 'center',
  },
  listGap: {
    gap: 8,
  },
  compactEmpty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 32,
  },
  categoriesScroll: {
    marginHorizontal: -20,
  },
  categoriesContent: {
    paddingHorizontal: 20,
    gap: 8,
  },
  categoryChip: {
    height: 38,
    borderRadius: 19,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  utilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 36,
  },
  flex: {
    flex: 1,
  },
});
