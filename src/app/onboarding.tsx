import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LogoMark } from '@/components/brand/LogoMark';
import { AppText, Button } from '@/components/ui/core';
import { useCopy } from '@/hooks/use-copy';
import { useAppStore } from '@/store/use-app-store';
import { useColors } from '@/theme/ThemeProvider';

const pages = [
  { title: 'onboard1Title', body: 'onboard1Body', mark: 'leaf' },
  { title: 'onboard2Title', body: 'onboard2Body', mark: 'scan' },
  { title: 'onboard3Title', body: 'onboard3Body', mark: 'compare' },
] as const;

export default function OnboardingScreen() {
  const t = useCopy();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const complete = useAppStore((state) => state.completeOnboarding);
  const scroller = useRef<ScrollViewInstance>(null);
  const [page, setPage] = useState(0);

  const finish = () => {
    complete();
    router.replace('/(tabs)');
  };

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (page > 0) {
        const next = page - 1;
        scroller.current?.scrollTo({ x: next * width, animated: true });
        setPage(next);
        return true;
      }
      BackHandler.exitApp();
      return true;
    });
    return () => subscription.remove();
  }, [page, width]);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: insets.top + 8 }]}>
      <View style={styles.top}>
        <LogoMark size={36} />
        <Pressable accessibilityRole="button" onPress={finish} hitSlop={8}>
          <AppText variant="label" color={colors.primary}>
            {t('skip')}
          </AppText>
        </Pressable>
      </View>
      <ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(event) => {
          setPage(Math.round(event.nativeEvent.contentOffset.x / width));
        }}
      >
        {pages.map((item) => (
          <View key={item.title} style={[styles.page, { width }]}>
            <OnboardingArt kind={item.mark} />
            <AppText variant="title" style={styles.copy}>
              {t(item.title)}
            </AppText>
            <AppText tone="secondary" style={styles.copy}>
              {t(item.body)}
            </AppText>
          </View>
        ))}
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + 18 }]}>
        <View style={styles.dots}>
          {pages.map((item, index) => (
            <View
              key={item.title}
              style={[
                styles.dot,
                { backgroundColor: index === page ? colors.primary : colors.border, width: index === page ? 18 : 7 },
              ]}
            />
          ))}
        </View>
        <Button label={page === pages.length - 1 ? t('getStarted') : t('next')} onPress={page === pages.length - 1 ? finish : () => {
          const next = page + 1;
          scroller.current?.scrollTo({ x: next * width, animated: true });
          setPage(next);
        }} />
      </View>
    </View>
  );
}

function OnboardingArt({ kind }: { kind: 'leaf' | 'scan' | 'compare' }) {
  const colors = useColors();
  if (kind === 'scan') {
    return (
      <View style={[styles.art, { backgroundColor: colors.backgroundDeep }]}>
        <View style={[styles.phone, { borderColor: colors.accent }]}>
          <View style={styles.finder}>
            <View style={[styles.scanLine, { backgroundColor: colors.accent }]} />
          </View>
        </View>
      </View>
    );
  }
  if (kind === 'compare') {
    return (
      <View style={[styles.art, { backgroundColor: colors.sage }]}>
        <View style={styles.columns}>
          <View style={[styles.column, { backgroundColor: colors.card }]} />
          <View style={[styles.column, { backgroundColor: colors.card }]} />
        </View>
      </View>
    );
  }
  return (
    <View style={[styles.art, { backgroundColor: colors.sage }]}>
      <LogoMark size={92} tone="lime" />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  top: {
    paddingHorizontal: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  page: { paddingHorizontal: 28, paddingTop: 28, gap: 14 },
  copy: { textAlign: 'left' },
  footer: { paddingHorizontal: 24, gap: 18 },
  dots: { flexDirection: 'row', gap: 6, justifyContent: 'center' },
  dot: { height: 7, borderRadius: 7 },
  art: {
    height: 220,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  phone: { width: 112, height: 168, borderRadius: 22, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  finder: { width: 72, height: 48, borderRadius: 8, borderWidth: 2, borderColor: '#C8E8A5', overflow: 'hidden', justifyContent: 'center' },
  scanLine: { height: 2 },
  columns: { flexDirection: 'row', gap: 12 },
  column: { width: 78, height: 120, borderRadius: 16 },
});
