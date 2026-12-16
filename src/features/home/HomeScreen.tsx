import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { LogoMark } from '@/components/brand/LogoMark';
import { AnimatedEntrance } from '@/components/ui/AnimatedEntrance';
import { AppText, Button, Card, EmptyState, Icon, Notice, Screen } from '@/components/ui/core';
import { categories } from '@/data/categories';
import { useCopy } from '@/hooks/use-copy';
import { useAppStore } from '@/store/use-app-store';
import { useColors } from '@/theme/ThemeProvider';
import { daysUntil, formatStamp } from '@/utils/dates';

export function HomeScreen() {
  const t = useCopy();
  const colors = useColors();
  const language = useAppStore((state) => state.language);
  const history = useAppStore((state) => state.history);
  const saved = useAppStore((state) => state.saved);
  const pantry = useAppStore((state) => state.pantry);
  const upcoming = pantry.filter((item) => {
    if (!item.expiryDate) {
      return false;
    }
    const days = daysUntil(item.expiryDate);
    return days !== null && days <= 14;
  });

  return (
    <Screen tab>
      <AnimatedEntrance>
        <View style={styles.brandRow}>
          <LogoMark size={40} />
          <View style={styles.brandCopy}>
            <AppText variant="heading">{t('appName')}</AppText>
            <AppText variant="caption" tone="secondary">
              {t('tagline')}
            </AppText>
          </View>
          <View style={[styles.guest, { backgroundColor: colors.sage }]}>
            <AppText variant="label" color={colors.primary}>
              {t('guest')}
            </AppText>
          </View>
        </View>
      </AnimatedEntrance>

      <AnimatedEntrance delay={60}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.navigate('/(tabs)/explore')}
          style={[styles.search, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <Icon name="search" size={18} color={colors.textMuted} />
          <AppText tone="muted">{t('searchProducts')}</AppText>
        </Pressable>
      </AnimatedEntrance>

      <AnimatedEntrance delay={110}>
        <Button label={t('scanProduct')} icon="barcode" onPress={() => router.navigate('/(tabs)/scan')} />
      </AnimatedEntrance>

      <AnimatedEntrance delay={160}>
        <View style={styles.row}>
          <Card style={styles.flex} onPress={() => router.navigate('/(tabs)/scan')}>
            <Icon name="scan" color={colors.primary} />
            <AppText variant="label">{t('scanBarcode')}</AppText>
          </Card>
          <Card
            style={styles.flex}
            onPress={() => router.navigate({ pathname: '/(tabs)/scan', params: { intent: 'label' } })}
          >
            <Icon name="document-text-outline" color={colors.primary} />
            <AppText variant="label">{t('scanLabel')}</AppText>
          </Card>
        </View>
      </AnimatedEntrance>

      <AnimatedEntrance delay={210}>
        <SectionTitle title={t('recentlyScanned')} action={history.length ? t('history') : undefined} onAction={() => router.push('/history')} />
      </AnimatedEntrance>
      {history.length === 0 ? (
        <Card>
          <EmptyState icon="time-outline" title={t('emptyRecentTitle')} body={t('emptyRecentBody')} />
        </Card>
      ) : (
        history.slice(0, 3).map((item) => (
          <CodeCard
            key={item.id}
            code={item.code}
            meta={`${t('manualEntryLabel')} · ${formatStamp(item.scannedAt)}`}
            onPress={() => router.push({ pathname: '/product/[code]', params: { code: item.code } })}
          />
        ))
      )}

      <AnimatedEntrance delay={260}>
        <SectionTitle title={t('savedProducts')} action={saved.length ? t('open') : undefined} onAction={() => router.push('/saved')} />
      </AnimatedEntrance>
      {saved.length === 0 ? (
        <Card>
          <EmptyState icon="bookmark-outline" title={t('emptySavedTitle')} body={t('emptySavedBody')} />
        </Card>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {saved.slice(0, 8).map((item) => (
            <Pressable
              key={item.code}
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/product/[code]', params: { code: item.code } })}
              style={[styles.chip, { backgroundColor: colors.card, borderColor: colors.border }]}
            >
              <AppText variant="label">{item.code}</AppText>
            </Pressable>
          ))}
        </ScrollView>
      )}

      <AnimatedEntrance delay={310}>
        <AppText variant="heading">{t('categories')}</AppText>
      </AnimatedEntrance>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {categories.map((category) => (
          <Pressable
            key={category.id}
            accessibilityRole="button"
            onPress={() => router.navigate({ pathname: '/(tabs)/explore', params: { category: category.id } })}
            style={[styles.chip, { backgroundColor: colors.sage }]}
          >
            <AppText variant="label" color={colors.primary}>
              {category[language]}
            </AppText>
          </Pressable>
        ))}
      </ScrollView>

      <AnimatedEntrance delay={360}>
        <Card onPress={() => router.push('/pantry')}>
          <View style={styles.inline}>
            <Icon name="cube-outline" color={colors.primary} />
            <View style={styles.flex}>
              <AppText variant="heading">{t('pantry')}</AppText>
              <AppText variant="caption" tone="secondary">
                {pantry.length === 0 ? t('pantryEmptyTitle') : String(pantry.length)}
              </AppText>
            </View>
            <Icon name="chevron-forward" color={colors.textMuted} />
          </View>
        </Card>
      </AnimatedEntrance>

      <AnimatedEntrance delay={410}>
        <AppText variant="heading">{t('expiryReminders')}</AppText>
      </AnimatedEntrance>
      {upcoming.length === 0 ? (
        <Card>
          <EmptyState icon="alarm-outline" title={t('emptyExpiryTitle')} body={t('emptyExpiryBody')} />
        </Card>
      ) : (
        upcoming.map((item) => {
          const days = item.expiryDate ? daysUntil(item.expiryDate) : null;
          const meta =
            days !== null && days < 0
              ? `${t('expiredOn')} · ${item.expiryDate}`
              : `${t('expiryIn')} · ${item.expiryDate}`;
          return <CodeCard key={item.id} code={item.code} meta={meta} onPress={() => router.push('/pantry')} />;
        })
      )}

      <Notice>{t('homeNote')}</Notice>
      <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/product/[code]', params: { code: 'preview' } })}>
        <AppText variant="label" color={colors.primary}>
          {t('openProductLayout')}
        </AppText>
      </Pressable>
    </Screen>
  );
}

function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  const colors = useColors();
  return (
    <View style={styles.inline}>
      <AppText variant="heading" style={styles.flex}>
        {title}
      </AppText>
      {action && onAction ? (
        <Pressable accessibilityRole="button" onPress={onAction} hitSlop={8}>
          <AppText variant="label" color={colors.primary}>
            {action}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

function CodeCard({ code, meta, onPress }: { code: string; meta: string; onPress: () => void }) {
  return (
    <Card onPress={onPress}>
      <AppText variant="heading">{code}</AppText>
      <AppText variant="caption" tone="secondary">
        {meta}
      </AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  brandCopy: { flex: 1, gap: 2 },
  guest: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 },
  search: {
    minHeight: 48,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  row: { flexDirection: 'row', gap: 12 },
  flex: { flex: 1 },
  chips: { gap: 8, paddingRight: 4 },
  chip: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1, borderColor: 'transparent' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
