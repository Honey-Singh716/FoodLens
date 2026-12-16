import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Icon } from '@/components/ui/core';
import { useCopy } from '@/hooks/use-copy';
import { useColors } from '@/theme/ThemeProvider';
import { lightTap } from '@/utils/haptics';

const tabs = [
  { name: 'index', label: 'home', icon: 'home-outline', active: 'home' },
  { name: 'explore', label: 'explore', icon: 'compass-outline', active: 'compass' },
  { name: 'scan', label: 'scan', icon: 'barcode-outline', active: 'barcode' },
  { name: 'compare', label: 'compare', icon: 'git-compare-outline', active: 'git-compare' },
  { name: 'profile', label: 'profile', icon: 'person-outline', active: 'person' },
] as const;

export function FoodLensTabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const t = useCopy();

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
          paddingBottom: Math.max(insets.bottom, 10),
        },
      ]}
    >
      {state.routes.map((route, index) => {
        const meta = tabs.find((tab) => tab.name === route.name);
        if (!meta) {
          return null;
        }
        const focused = state.index === index;
        const onPress = () => {
          void lightTap();
          const event = emitter.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !event.defaultPrevented) {
            navigateToTab(route.key);
          }
        };
        if (meta.name === 'scan') {
          return (
            <Pressable
              key={route.key}
              accessibilityRole="button"
              accessibilityLabel={t('scan')}
              accessibilityState={{ selected: focused }}
              onPress={onPress}
              style={styles.slot}
            >
              <View style={[styles.scan, { backgroundColor: '#214E36', borderColor: focused ? '#C8E8A5' : '#214E36' }]}>
                <Icon name="barcode" size={26} color="#F7F8F2" />
              </View>
              <AppText variant="label" color={focused ? colors.primary : colors.textMuted}>
                {t('scan')}
              </AppText>
            </Pressable>
          );
        }
        return (
          <Pressable
            key={route.key}
            accessibilityRole="button"
            accessibilityLabel={t(meta.label)}
            accessibilityState={{ selected: focused }}
            onPress={onPress}
            style={styles.slot}
          >
            <Icon name={focused ? meta.active : meta.icon} size={22} color={focused ? colors.primary : colors.textMuted} />
            <AppText variant="label" color={focused ? colors.primary : colors.textMuted}>
              {t(meta.label)}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingTop: 8,
  },
  slot: { flex: 1, alignItems: 'center', gap: 4, minHeight: 56 },
  scan: {
    width: 56,
    height: 56,
    borderRadius: 20,
    marginTop: -26,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#142D22',
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
});
