import { Image } from 'expo-image';
import { type ReactNode, useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { AppText, Icon, Skeleton } from '@/components/ui/core';
import { ScalePressable } from '@/components/ui/ScalePressable';
import { useCopy } from '@/hooks/use-copy';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useResolvedProduct } from '@/services/products/resolver';
import { useColors } from '@/theme/ThemeProvider';
import type { ProductDisplayMeta } from '@/types/records';
import { lightTap } from '@/utils/haptics';

type Props = {
  code: string;
  initialMeta?: ProductDisplayMeta;
  secondaryText?: string | null;
  onPress: () => void;
  showChevron?: boolean;
  saved?: boolean;
  onToggleSaved?: () => void;
  rightSlot?: ReactNode;
  accessibilityLabel?: string;
};

export function ProductRow({
  code,
  initialMeta,
  secondaryText,
  onPress,
  showChevron = true,
  saved,
  onToggleSaved,
  rightSlot,
  accessibilityLabel,
}: Props) {
  const t = useCopy();
  const colors = useColors();
  const reduced = useReducedMotion();
  const { loading, name, brand, imageUrl } = useResolvedProduct(code, initialMeta);

  const fadeOpacity = useSharedValue(loading ? 0.6 : 1);
  const bookmarkScale = useSharedValue(1);

  useEffect(() => {
    if (!loading) {
      fadeOpacity.value = reduced ? 1 : withTiming(1, { duration: 180 });
    }
  }, [fadeOpacity, loading, reduced]);

  const contentAnimStyle = useAnimatedStyle(() => ({
    opacity: fadeOpacity.value,
  }));

  const bookmarkAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: bookmarkScale.value }],
  }));

  const displayTitle = name ?? t('unknownProduct');
  const secondaryParts = name
    ? [brand, secondaryText].filter(Boolean)
    : [code, brand, secondaryText].filter(Boolean);
  const subtitle = secondaryParts.join(' · ') || code;

  const handleBookmarkPress = () => {
    if (!onToggleSaved) {
      return;
    }
    void lightTap();
    if (!reduced) {
      bookmarkScale.set(
        withSequence(
          withTiming(1.18, { duration: 90 }),
          withTiming(1, { duration: 110 }),
        ),
      );
    }
    onToggleSaved();
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <ScalePressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? `${displayTitle}, ${subtitle}`}
        onPress={onPress}
        containerStyle={styles.mainWrap}
        style={styles.mainButton}
      >
        <View style={[styles.thumb, { backgroundColor: colors.sage, borderColor: colors.border }]}>
          {loading && !imageUrl ? (
            <Skeleton height={48} width={48} borderRadius={10} />
          ) : imageUrl ? (
            <Image
              source={{ uri: imageUrl }}
              style={styles.thumbImage}
              contentFit="contain"
              transition={reduced ? 0 : 180}
            />
          ) : (
            <Icon name="cube-outline" size={22} color={colors.textMuted} />
          )}
        </View>

        <Animated.View style={[styles.meta, contentAnimStyle]}>
          {loading && !name ? (
            <View style={styles.skeletonStack}>
              <Skeleton height={16} width="64%" />
              <Skeleton height={13} width="46%" />
            </View>
          ) : (
            <>
              <AppText variant="productTitle" numberOfLines={2}>
                {displayTitle}
              </AppText>
              <AppText variant="caption" tone="secondary" numberOfLines={1}>
                {subtitle}
              </AppText>
            </>
          )}
        </Animated.View>

        {!onToggleSaved && !rightSlot && showChevron ? (
          <Icon name="chevron-forward" size={18} color={colors.textMuted} />
        ) : null}
      </ScalePressable>

      {onToggleSaved ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={saved ? t('unsaveLabel') : t('saveLabel')}
          accessibilityState={{ selected: saved }}
          onPress={handleBookmarkPress}
          hitSlop={6}
          style={styles.actionButton}
        >
          <Animated.View style={bookmarkAnimStyle}>
            <Icon
              name={saved ? 'bookmark' : 'bookmark-outline'}
              size={22}
              color={saved ? colors.primary : colors.textMuted}
            />
          </Animated.View>
        </Pressable>
      ) : null}

      {rightSlot ? <View style={styles.rightSlot}>{rightSlot}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    minHeight: 68,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  mainWrap: {
    flex: 1,
  },
  mainButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 68,
  },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbImage: {
    width: '100%',
    height: '100%',
    backgroundColor: '#FFFFFF',
  },
  meta: {
    flex: 1,
    gap: 2,
    justifyContent: 'center',
  },
  skeletonStack: {
    gap: 6,
  },
  actionButton: {
    width: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 4,
  },
  rightSlot: {
    paddingRight: 12,
  },
});
