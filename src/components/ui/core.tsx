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
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useColors } from '@/theme/ThemeProvider';
import { lightTap } from '@/utils/haptics';

type IonName = React.ComponentProps<typeof Ionicons>['name'];

const textStyles = StyleSheet.create({
  display: { fontSize: 32, lineHeight: 38, fontWeight: '700' },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '700' },
  heading: { fontSize: 17, lineHeight: 23, fontWeight: '600' },
  body: { fontSize: 15, lineHeight: 22, fontWeight: '400' },
  label: { fontSize: 13, lineHeight: 18, fontWeight: '600' },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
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
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost';
  icon?: IonName;
}) {
  const colors = useColors();
  const background =
    variant === 'primary' ? colors.primary : variant === 'secondary' ? colors.sage : 'transparent';
  const foreground = variant === 'primary' ? colors.primaryText : colors.primary;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        void lightTap();
        onPress();
      }}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: background, opacity: pressed ? 0.86 : 1 },
        variant === 'ghost' && { borderWidth: 1, borderColor: colors.border },
      ]}
    >
      {icon ? <Icon name={icon} size={18} color={foreground} /> : null}
      <AppText variant="label" color={foreground} style={styles.buttonLabel}>
        {label}
      </AppText>
    </Pressable>
  );
}

export function Card({
  children,
  onPress,
  style,
}: {
  children: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = useColors();
  const body = (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, shadowColor: colors.shadow }, style]}>
      {children}
    </View>
  );
  if (!onPress) {
    return body;
  }
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.92 : 1 })}>
      {body}
    </Pressable>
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
}: {
  children: ReactNode;
  tab?: boolean;
  refreshControl?: React.ReactElement<RefreshControlProps>;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{
        paddingTop: insets.top + 8,
        paddingBottom: tab ? 28 : insets.bottom + 32,
        paddingHorizontal: 20,
      }}
      refreshControl={refreshControl}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.stack}>{children}</View>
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
          hitSlop={12}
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
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.sheetModal}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={title} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.sheet, { backgroundColor: colors.card, paddingBottom: insets.bottom + 20 }]}>
          <View style={[styles.handle, { backgroundColor: colors.border }]} />
          <View style={styles.sheetHeader}>
            <AppText variant="heading">{title}</AppText>
            <Pressable accessibilityRole="button" hitSlop={10} onPress={onClose}>
              <Icon name="close" size={22} />
            </Pressable>
          </View>
          {children}
        </View>
      </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

export function Skeleton({ height = 14, width = '100%' }: { height?: number; width?: number | `${number}%` }) {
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
      style={[{ height, width, borderRadius: 8, backgroundColor: colors.sage }, animated]}
    />
  );
}

export function useSectionOpen(initial = false) {
  return useState(initial);
}

const styles = StyleSheet.create({
  button: {
    minHeight: 52,
    borderRadius: 16,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonLabel: { fontSize: 15 },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 8,
    elevation: 1,
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  notice: { borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12 },
  empty: { alignItems: 'center', gap: 8, paddingVertical: 12 },
  emptyIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
  stack: { gap: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingBottom: 12 },
  back: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1 },
  segment: { flexDirection: 'row', borderRadius: 14, padding: 4, gap: 4 },
  segmentItem: { flex: 1, minHeight: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  sheetModal: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(20, 45, 34, 0.35)' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 10, gap: 14 },
  handle: { width: 42, height: 4, borderRadius: 2, alignSelf: 'center' },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
});
