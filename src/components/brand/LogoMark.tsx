import { StyleSheet, View } from 'react-native';

export function LogoMark({ size = 44, tone = 'soft' }: { size?: number; tone?: 'soft' | 'lime' }) {
  const ground = tone === 'lime' ? '#C8E8A5' : '#E2EBDD';
  const leaf = '#214E36';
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
