import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, type ComponentProps } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui/core';
import { useCopy } from '@/hooks/use-copy';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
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
          return <ScanTab key={route.key} focused={focused} onPress={onPress} />;
        }
        return (
          <RegularTab
            key={route.key}
            focused={focused}
            onPress={onPress}
            icon={focused ? meta.active : meta.icon}
            label={t(meta.label)}
          />
        );
      })}
    </View>
  );
}

function RegularTab({
  focused,
  onPress,
  icon,
  label,
}: {
  focused: boolean;
  onPress: () => void;
  icon: ComponentProps<typeof Icon>['name'];
  label: string;
}) {
  const colors = useColors();
  const reduced = useReducedMotion();
  const progress = useSharedValue(focused ? 1 : 0);

  useEffect(() => {
    progress.value = withTiming(focused ? 1 : 0, { duration: reduced ? 0 : 175 });
  }, [focused, progress, reduced]);

  const labelStyle = useAnimatedStyle(() => ({
    color: interpolateColor(progress.value, [0, 1], [colors.textMuted, colors.primary]),
  }));

  const iconWrapStyle = useAnimatedStyle(() => ({
    opacity: 0.78 + progress.value * 0.22,
  }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: focused }}
      android_ripple={Platform.OS === 'android' ? { color: colors.ripple, borderless: true } : undefined}
      onPress={onPress}
      style={styles.slot}
    >
      <Animated.View style={[styles.iconBox, iconWrapStyle]}>
        <Icon name={icon} size={22} color={focused ? colors.primary : colors.textMuted} />
      </Animated.View>
      <Animated.Text style={[styles.label, labelStyle]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
        {label}
      </Animated.Text>
    </Pressable>
  );
}

function ScanTab({ focused, onPress }: { focused: boolean; onPress: () => void }) {
  const colors = useColors();
  const t = useCopy();
  const reduced = useReducedMotion();
  const progress = useSharedValue(focused ? 1 : 0);

  useEffect(() => {
    progress.value = withTiming(focused ? 1 : 0, { duration: reduced ? 0 : 175 });
  }, [focused, progress, reduced]);

  const labelStyle = useAnimatedStyle(() => ({
    color: interpolateColor(progress.value, [0, 1], [colors.textMuted, colors.primary]),
  }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('scan')}
      accessibilityState={{ selected: focused }}
      android_ripple={Platform.OS === 'android' ? { color: colors.ripple, borderless: true } : undefined}
      onPress={onPress}
      style={styles.slot}
    >
      <View
        style={[
          styles.scanPill,
          {
            backgroundColor: colors.primaryButton,
            borderColor: focused ? colors.accent : 'transparent',
          },
        ]}
      >
        <Icon name="barcode-outline" size={22} color={colors.primaryButtonText} />
      </View>
      <Animated.Text style={[styles.label, labelStyle]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
        {t('scan')}
      </Animated.Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingTop: 8,
  },
  slot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    minHeight: 56,
  },
  iconBox: {
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scanPill: {
    width: 44,
    height: 36,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 11.5,
    lineHeight: 15,
    fontWeight: '600',
  },
});
