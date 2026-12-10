import { useEffect } from 'react';
import { View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useTheme } from '@/theme/ThemeProvider';

/** Pulsing placeholder that mirrors the final layout, so screens never sit blank. */
export function Skeleton({ w = '100%', h = 14, r = 8, style }: { w?: DimensionValue; h?: number; r?: number; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  const o = useSharedValue(0.55);
  useEffect(() => {
    o.value = withRepeat(withTiming(1, { duration: 850, easing: Easing.inOut(Easing.quad) }), -1, true);
  }, [o]);
  const anim = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={[{ width: w, height: h, borderRadius: r, backgroundColor: t.colors.skeleton }, anim, style]} />;
}

export function SkeletonCard() {
  const t = useTheme();
  return (
    <View style={[{ backgroundColor: t.colors.card, borderRadius: 20, padding: 16, flexDirection: 'row', gap: 14 }, t.shadow.card]}>
      <Skeleton w={56} h={56} r={16} />
      <View style={{ flex: 1, gap: 10, justifyContent: 'center' }}>
        <Skeleton w="70%" h={15} />
        <Skeleton w="45%" h={12} />
        <Skeleton w="30%" h={12} />
      </View>
    </View>
  );
}

export function SkeletonList({ count = 6 }: { count?: number }) {
  return (
    <View style={{ gap: 12 }} accessibilityLabel="Loading" accessible>
      {Array.from({ length: count }, (_, i) => (
        <SkeletonCard key={i} />
      ))}
    </View>
  );
}
