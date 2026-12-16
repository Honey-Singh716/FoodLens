import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Image } from 'expo-image';

import { AppText, Button, Card, EmptyState, Icon, Notice, Screen } from '@/components/ui/core';
import { categories } from '@/data/categories';
import { useCopy } from '@/hooks/use-copy';
import { searchProducts, type ProductHit } from '@/services/products/search';
import { useAppStore } from '@/store/use-app-store';
import { useColors } from '@/theme/ThemeProvider';

export function ExploreScreen() {
  const t = useCopy();
  const colors = useColors();
  const language = useAppStore((state) => state.language);
  const params = useLocalSearchParams<{ category?: string; q?: string }>();
  const [query, setQuery] = useState(typeof params.q === 'string' ? params.q : '');
  const [category, setCategory] = useState(typeof params.category === 'string' ? params.category : 'all');
  const [hits, setHits] = useState<ProductHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(1);
  const [refreshing, setRefreshing] = useState(false);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  const runSearch = useCallback(async (nextPage: number, replace: boolean) => {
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
    debounce.current = setTimeout(() => {
      void runSearch(1, true);
    }, 450);
    return () => {
      if (debounce.current) {
        clearTimeout(debounce.current);
      }
    };
  }, [runSearch]);

  const active = query.trim().length > 0 || category !== 'all';

  return (
    <Screen
      tab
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
      <AppText variant="title">{t('explore')}</AppText>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder={t('searchPlaceholder')}
        placeholderTextColor={colors.textMuted}
        accessibilityLabel={t('searchProducts')}
        autoCorrect={false}
        style={[styles.input, { color: colors.text, backgroundColor: colors.card, borderColor: colors.border }]}
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <Chip label={t('allCategories')} selected={category === 'all'} onPress={() => setCategory('all')} />
        {categories.map((item) => (
          <Chip
            key={item.id}
            label={item[language]}
            selected={category === item.id}
            onPress={() => setCategory(item.id)}
          />
        ))}
      </ScrollView>

      {error ? <Notice>{error}</Notice> : null}

      {!active ? (
        <Card>
          <EmptyState icon="compass-outline" title={t('catalogPending')} body={t('exploreHint')} />
        </Card>
      ) : hits.length === 0 && !loading ? (
        <Card>
          <EmptyState icon="search-outline" title={t('noResults')} body={t('noResultsBody')} />
        </Card>
      ) : (
        <View style={{ gap: 10 }}>
          {hits.map((hit) => (
            <Card key={hit.code} onPress={() => router.push({ pathname: '/product/[code]', params: { code: hit.code } })}>
              <View style={styles.hitRow}>
                <View style={[styles.hitImage, { backgroundColor: colors.sage }]}>
                  {hit.imageUrl ? (
                    <Image source={{ uri: hit.imageUrl }} style={styles.hitImageInner} contentFit="contain" />
                  ) : (
                    <AppText variant="caption" tone="muted">
                      {hit.code}
                    </AppText>
                  )}
                </View>
                <View style={styles.flex}>
                  <AppText variant="heading" numberOfLines={2}>
                    {hit.name ?? hit.code}
                  </AppText>
                  <AppText variant="caption" tone="secondary" numberOfLines={1}>
                    {[hit.brand, hit.code].filter(Boolean).join(' · ')}
                  </AppText>
                </View>
                <Icon name="chevron-forward" size={18} color={colors.textMuted} />
              </View>
            </Card>
          ))}
          {loading ? <AppText variant="caption" tone="secondary">{t('loading')}</AppText> : null}
          {hasMore && !loading ? <Button label={t('loadMore')} variant="secondary" onPress={() => void runSearch(page + 1, false)} /> : null}
        </View>
      )}
    </Screen>
  );
}

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, { backgroundColor: selected ? colors.primary : colors.sage }]}
    >
      <AppText variant="label" color={selected ? colors.primaryText : colors.primary}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: 48,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  chips: { gap: 8 },
  chip: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 10 },
  hitRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  hitImage: { width: 56, height: 56, borderRadius: 14, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  hitImageInner: { width: '100%', height: '100%' },
  flex: { flex: 1 },
});
