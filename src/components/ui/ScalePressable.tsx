import { type ReactNode } from 'react';
import {
  Platform,
  Pressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useColors } from '@/theme/ThemeProvider';

type Props = Omit<PressableProps, 'style'> & {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  scaleTo?: number;
  rippleColor?: string;
  disableRipple?: boolean;
};

/**
 * Lightweight pressable with subtle 1 -> 0.98 scale animation (100-140ms)
 * and native Android ripple feedback, respecting reduced-motion settings.
 */
export function ScalePressable({
  children,
  style,
  containerStyle,
  scaleTo = 0.98,
  rippleColor,
  disableRipple = false,
  disabled,
  onPressIn,
  onPressOut,
  ...rest
}: Props) {
  const colors = useColors();
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={[containerStyle, animatedStyle]}>
      <Pressable
        {...rest}
        disabled={disabled}
        android_ripple={
          Platform.OS === 'android' && !disableRipple && !disabled
            ? { color: rippleColor ?? colors.ripple, borderless: false }
            : undefined
        }
        onPressIn={(event) => {
          if (!reduced && !disabled) {
            scale.set(withTiming(scaleTo, { duration: 110 }));
          }
          onPressIn?.(event);
        }}
        onPressOut={(event) => {
          if (!reduced) {
            scale.set(withTiming(1, { duration: 130 }));
          }
          onPressOut?.(event);
        }}
        style={({ pressed }) => [
          style,
          Platform.OS !== 'android' && pressed && !disabled ? { opacity: 0.88 } : null,
        ]}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}
