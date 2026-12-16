import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { type ReactNode, useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  type TextProps,
  View,
  type RefreshControlProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScalePressable } from '@/components/ui/ScalePressable';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useColors } from '@/theme/ThemeProvider';
import { lightTap } from '@/utils/haptics';

type IonName = React.ComponentProps<typeof Ionicons>['name'];

const textStyles = StyleSheet.create({
  display: { fontSize: 30, lineHeight: 36, fontWeight: '700' },
  title: { fontSize: 27, lineHeight: 33, fontWeight: '700', letterSpacing: -0.3 },
  heading: { fontSize: 18.5, lineHeight: 24, fontWeight: '600' },
  productTitle: { fontSize: 15.5, lineHeight: 21, fontWeight: '600' },
  body: { fontSize: 15, lineHeight: 22, fontWeight: '400' },
  label: { fontSize: 13.5, lineHeight: 18, fontWeight: '600' },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
  navLabel: { fontSize: 11.5, lineHeight: 15, fontWeight: '600' },
});

export function AppText({
  variant = 'body',
  tone = 'primary',
  color,
  style,
  ...props
}: TextProps & {
  variant?: keyof typeof textStyles;
  tone?: 'primary' | 'secondary' | 'muted';
  color?: string;
}) {
  const colors = useColors();
  const resolved =
    color ??
    (tone === 'secondary' ? colors.textSecondary : tone === 'muted' ? colors.textMuted : colors.text);
  return <Text {...props} style={[textStyles[variant], { color: resolved }, style]} />;
}

export function Icon({ name, size = 22, color }: { name: IonName; size?: number; color?: string }) {
  const colors = useColors();
  return <Ionicons name={name} size={size} color={color ?? colors.text} />;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  disabled = false,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'destructive';
  icon?: IonName;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = useColors();
  const background =
    variant === 'primary'
      ? colors.primaryButton
      : variant === 'secondary'
        ? colors.sage
        : variant === 'destructive'
          ? colors.destructiveSurface
          : colors.surface;
  const foreground =
    variant === 'primary'
      ? colors.primaryButtonText
      : variant === 'destructive'
        ? colors.destructive
        : variant === 'ghost'
          ? colors.text
          : colors.primary;
  return (
    <ScalePressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => {
        void lightTap();
        onPress();
      }}
      rippleColor={variant === 'primary' ? 'rgba(255,255,255,0.16)' : colors.ripple}
      style={[
        styles.button,
        { backgroundColor: background, opacity: disabled ? 0.55 : 1 },
        variant === 'ghost' && { borderWidth: 1, borderColor: colors.border },
        variant === 'destructive' && { borderWidth: 1, borderColor: colors.destructive },
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={20} color={foreground} /> : null}
      <AppText variant="label" color={foreground} style={styles.buttonLabel}>
        {label}
      </AppText>
    </ScalePressable>
  );
}

export function Card({
  children,
  onPress,
  style,
  accessibilityLabel,
}: {
  children: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const colors = useColors();
  const body = (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }, style]}>
      {children}
    </View>
  );
  if (!onPress) {
    return body;
  }
  return (
    <ScalePressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={{ borderRadius: 14, overflow: 'hidden' }}
    >
      {body}
    </ScalePressable>
  );
}

export function Notice({ children }: { children: string }) {
  const colors = useColors();
  return (
    <View style={[styles.notice, { backgroundColor: colors.sage }]}>
      <AppText variant="caption" tone="secondary">
        {children}
      </AppText>
    </View>
  );
}

export function EmptyState({
  icon,
  title,
  body,
}: {
  icon: IonName;
  title: string;
  body: string;
}) {
  const colors = useColors();
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: colors.sage }]}>
        <Icon name={icon} color={colors.primary} />
      </View>
      <AppText variant="heading" style={styles.center}>
        {title}
      </AppText>
      <AppText tone="secondary" style={styles.center}>
        {body}
      </AppText>
    </View>
  );
}

export function Screen({
  children,
  tab = false,
  refreshControl,
  gap = 20,
}: {
  children: ReactNode;
  tab?: boolean;
  refreshControl?: React.ReactElement<RefreshControlProps>;
  gap?: number;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{
        paddingTop: insets.top + 8,
        paddingBottom: tab ? 24 : insets.bottom + 32,
        paddingHorizontal: 20,
      }}
      refreshControl={refreshControl}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View style={{ gap }}>{children}</View>
    </ScrollView>
  );
}

export function StackScreen({ title, children }: { title: string; children: ReactNode }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top }}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={title}
          hitSlop={10}
          onPress={() => router.back()}
          style={[styles.back, { backgroundColor: colors.sage }]}
        >
          <Icon name="arrow-back" size={20} color={colors.primary} />
        </Pressable>
        <AppText variant="heading" style={styles.headerTitle} numberOfLines={1}>
          {title}
        </AppText>
      </View>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 32 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.stack}>{children}</View>
      </ScrollView>
    </View>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const colors = useColors();
  return (
    <View style={[styles.segment, { backgroundColor: colors.sage }]}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => {
              void lightTap();
              onChange(option.value);
            }}
            style={[styles.segmentItem, { backgroundColor: selected ? colors.card : 'transparent' }]}
          >
            <AppText variant="label" color={selected ? colors.text : colors.textSecondary} style={styles.center}>
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Sheet({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const translateY = useSharedValue(280);
  const backdropOpacity = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      if (reduced) {
        translateY.value = 0;
        backdropOpacity.value = 1;
      } else {
        translateY.value = 280;
        backdropOpacity.value = 0;
        translateY.value = withTiming(0, { duration: 250, easing: Easing.out(Easing.cubic) });
        backdropOpacity.value = withTiming(1, { duration: 220 });
      }
    }
  }, [backdropOpacity, reduced, translateY, visible]);

  const panGesture = Gesture.Pan()
    .onUpdate((event) => {
      if (event.translationY > 0) {
        translateY.set(event.translationY);
      }
    })
    .onEnd((event) => {
      if (event.translationY > 72 || event.velocityY > 550) {
        runOnJS(onClose)();
      } else {
        translateY.set(withTiming(0, { duration: reduced ? 0 : 200 }));
      }
    });

  const sheetAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));
  const backdropAnimStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  return (
    <Modal visible={visible} transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <GestureHandlerRootView style={styles.sheetModal}>
        <Animated.View style={[styles.backdrop, backdropAnimStyle]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={title} />
        </Animated.View>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <Animated.View
            style={[
              styles.sheet,
              { backgroundColor: colors.card, borderTopColor: colors.border, paddingBottom: Math.max(insets.bottom, 16) + 8 },
              sheetAnimStyle,
            ]}
          >
            <GestureDetector gesture={panGesture}>
              <View style={styles.sheetGrabZone}>
                <View style={[styles.handle, { backgroundColor: colors.border }]} />
                <View style={styles.sheetHeader}>
                  <AppText variant="heading" style={styles.flex}>
                    {title}
                  </AppText>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Close"
                    hitSlop={10}
                    onPress={onClose}
                    style={styles.sheetClose}
                  >
                    <Icon name="close" size={22} color={colors.textSecondary} />
                  </Pressable>
                </View>
              </View>
            </GestureDetector>
            {children}
          </Animated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}

export function Skeleton({
  height = 14,
  width = '100%',
  borderRadius = 8,
}: {
  height?: number;
  width?: number | `${number}%`;
  borderRadius?: number;
}) {
  const colors = useColors();
  const reduced = useReducedMotion();
  const opacity = useSharedValue(0.45);

  useEffect(() => {
    if (reduced) {
      return;
    }
    opacity.value = withRepeat(withTiming(0.9, { duration: 800 }), -1, true);
  }, [opacity, reduced]);

  const animated = useAnimatedStyle(() => ({ opacity: reduced ? 0.7 : opacity.value }));
  return (
    <Animated.View
      style={[{ height, width, borderRadius, backgroundColor: colors.sage }, animated]}
    />
  );
}

export function useSectionOpen(initial = false) {
  return useState(initial);
}

const styles = StyleSheet.create({
  button: {
    minHeight: 50,
    borderRadius: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonLabel: { fontSize: 15 },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  notice: { borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12 },
  empty: { alignItems: 'center', gap: 8, paddingVertical: 10 },
  emptyIcon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
  stack: { gap: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 10 },
  back: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1 },
  segment: { flexDirection: 'row', borderRadius: 12, padding: 4, gap: 4 },
  segmentItem: { flex: 1, minHeight: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  sheetModal: { flex: 1, justifyContent: 'flex-end' },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(16, 26, 20, 0.42)',
  },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 12,
    maxHeight: '88%',
  },
  sheetGrabZone: { gap: 12 },
  handle: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center' },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  sheetClose: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  flex: { flex: 1 },
});
