import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { AppText, Icon } from '@/components/ui/core';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useColors, useScheme } from '@/theme/ThemeProvider';

type ToastTone = 'info' | 'success' | 'error';

type ToastState = {
  id: number;
  message: string | null;
  tone: ToastTone;
  show: (message: string, tone?: ToastTone) => void;
  hide: () => void;
};

export const useToastStore = create<ToastState>((set) => ({
  id: 0,
  message: null,
  tone: 'info',
  show: (message, tone = 'info') => set((state) => ({ id: state.id + 1, message, tone })),
  hide: () => set({ message: null }),
}));

export function showToast(message: string, tone: ToastTone = 'info') {
  useToastStore.getState().show(message, tone);
}

/**
 * Top-positioned accessible toast banner that never covers bottom navigation controls.
 */
export function ToastHost() {
  const colors = useColors();
  const scheme = useScheme();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const { id, message, tone, hide } = useToastStore();
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(-12);

  useEffect(() => {
    if (!message) {
      opacity.value = withTiming(0, { duration: reduced ? 0 : 160 });
      return;
    }
    if (reduced) {
      opacity.value = 1;
      translateY.value = 0;
    } else {
      opacity.value = withTiming(1, { duration: 180 });
      translateY.value = withTiming(0, { duration: 180 });
    }
    const timer = setTimeout(() => {
      hide();
    }, 3200);
    return () => clearTimeout(timer);
  }, [hide, id, message, opacity, reduced, translateY]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  if (!message) {
    return null;
  }

  const backgroundColor =
    tone === 'error'
      ? colors.destructive
      : scheme === 'dark'
        ? colors.elevatedSurface
        : '#142D22';
  const textColor = '#F1F5EE';
  const iconName =
    tone === 'error'
      ? 'alert-circle-outline'
      : tone === 'success'
        ? 'checkmark-circle-outline'
        : 'information-circle-outline';

  return (
    <View
      pointerEvents="box-none"
      style={[styles.host, { top: insets.top + 8 }]}
      accessibilityLiveRegion="polite"
    >
      <Animated.View style={[styles.toast, { backgroundColor }, animStyle]}>
        <Pressable
          accessibilityRole="alert"
          onPress={hide}
          style={styles.inner}
        >
          <Icon name={iconName} size={18} color={textColor} />
          <AppText variant="caption" color={textColor} style={styles.text} numberOfLines={2}>
            {message}
          </AppText>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    left: 20,
    right: 20,
    zIndex: 100,
    alignItems: 'center',
  },
  toast: {
    width: '100%',
    maxWidth: 460,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    elevation: 4,
    shadowColor: '#000000',
    shadowOpacity: 0.16,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  text: {
    flex: 1,
    fontWeight: '500',
  },
});
