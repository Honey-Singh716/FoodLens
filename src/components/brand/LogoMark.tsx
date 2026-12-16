import { StyleSheet, View } from 'react-native';

import { useScheme } from '@/theme/ThemeProvider';

export function LogoMark({
  size = 44,
  tone = 'soft',
  bare = false,
}: {
  size?: number;
  tone?: 'soft' | 'lime';
  bare?: boolean;
}) {
  const scheme = useScheme();
  const ground = tone === 'lime' ? '#C8E8A5' : '#E2EBDD';
  const leaf = bare && scheme === 'dark' ? '#C8E8A5' : '#214E36';

  if (bare) {
    return (
      <View
        accessibilityElementsHidden
        style={[styles.mark, { width: size, height: size }]}
      >
        <View
          style={{
            width: size * 0.56,
            height: size * 0.84,
            borderTopLeftRadius: size,
            borderBottomRightRadius: size,
            backgroundColor: leaf,
            transform: [{ rotate: '-20deg' }],
          }}
        />
      </View>
    );
  }

  return (
    <View
      accessibilityElementsHidden
      style={[
        styles.mark,
        {
          width: size,
          height: size,
          borderRadius: size * 0.32,
          backgroundColor: ground,
        },
      ]}
    >
      <View
        style={{
          width: size * 0.34,
          height: size * 0.52,
          borderTopLeftRadius: size,
          borderBottomRightRadius: size,
          backgroundColor: leaf,
          transform: [{ rotate: '-28deg' }],
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  mark: { alignItems: 'center', justifyContent: 'center' },
});
