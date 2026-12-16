import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { LogoMark } from '@/components/brand/LogoMark';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

const BAR_HEIGHTS = [18, 34, 22, 44, 26, 36, 16];

function Bar({
  index,
  grow,
  fade,
}: {
  index: number;
  grow: SharedValue<number>;
  fade: SharedValue<number>;
}) {
  const style = useAnimatedStyle(() => ({
    opacity: (0.3 + grow.value * 0.7) * (1 - fade.value),
    transform: [{ scaleY: 0.25 + grow.value * 0.75 }],
  }));
  return <Animated.View style={[styles.bar, { height: BAR_HEIGHTS[index] }, style]} />;
}

export function SplashSequence({ onFinish }: { onFinish: () => void }) {
  const reduced = useReducedMotion();
  const onFinishRef = useRef(onFinish);
  useEffect(() => {
    onFinishRef.current = onFinish;
  }, [onFinish]);
  const grow = useSharedValue(reduced ? 1 : 0);
  const scan = useSharedValue(0);
  const fade = useSharedValue(reduced ? 1 : 0);
  const word = useSharedValue(reduced ? 1 : 0);

  useEffect(() => {
    SplashScreen.hideAsync().catch(() => undefined);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const finish = () => {
      if (!cancelled) {
        onFinishRef.current();
      }
    };
    if (reduced) {
      const timer = setTimeout(finish, 650);
      return () => {
        cancelled = true;
        clearTimeout(timer);
      };
    }
    grow.value = withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) });
    scan.value = withRepeat(withTiming(1, { duration: 680, easing: Easing.inOut(Easing.quad) }), 2, true);
    const toMark = setTimeout(() => {
      fade.value = withTiming(1, { duration: 360 });
    }, 980);
    const toWord = setTimeout(() => {
      word.value = withTiming(1, { duration: 280 });
    }, 1240);
    const done = setTimeout(finish, 1780);
    return () => {
      cancelled = true;
      clearTimeout(toMark);
      clearTimeout(toWord);
      clearTimeout(done);
    };
  }, [fade, grow, reduced, scan, word]);

  const lineStyle = useAnimatedStyle(() => ({
    opacity: 1 - fade.value,
    transform: [{ translateY: scan.value * 86 }],
  }));
  const wordStyle = useAnimatedStyle(() => ({
    opacity: word.value,
    transform: [{ translateY: (1 - word.value) * 8 }],
  }));
  const markStyle = useAnimatedStyle(() => ({
    opacity: fade.value,
  }));

  return (
    <View style={styles.screen} accessibilityRole="header">
      <View style={styles.stage}>
        <View style={styles.bars}>
          {BAR_HEIGHTS.map((_, index) => (
            <Bar key={index} index={index} grow={grow} fade={fade} />
          ))}
          <Animated.View style={[styles.line, lineStyle]} />
        </View>
        <Animated.View style={[styles.markSlot, markStyle]}>
          <LogoMark size={84} tone="lime" />
        </Animated.View>
      </View>
      <Animated.View style={wordStyle}>
        <Animated.Text style={styles.word}>FOODLENS</Animated.Text>
        <Animated.Text style={styles.tagline}>{"Know what's inside."}</Animated.Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#142D22',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 28,
  },
  stage: { width: 140, height: 110, alignItems: 'center', justifyContent: 'center' },
  bars: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 52,
  },
  bar: {
    width: 6,
    marginHorizontal: 3,
    borderRadius: 3,
    backgroundColor: '#C8E8A5',
  },
  line: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: 2,
    backgroundColor: '#F7F8F2',
  },
  markSlot: { position: 'absolute' },
  word: {
    color: '#F7F8F2',
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '700',
    letterSpacing: 3,
    textAlign: 'center',
  },
  tagline: {
    color: '#C8E8A5',
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: 6,
  },
});
