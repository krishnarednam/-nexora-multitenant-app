import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Path, RadialGradient, Stop, LinearGradient as SvgGradient } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

/**
 * Animated launch screen built from the Nexora mark.
 *
 * It starts pixel-identical to the native splash (same background, same 120dp tile,
 * same artwork), so hiding the native splash is invisible; then the layers "stack"
 * in a slow breathing loop with a soft glow while the app boots. It leaves as soon
 * as booting is finished (`done`) — there is no fixed duration — apart from a short
 * floor so a very fast start does not flash.
 */

const BG = '#0B0E14';
const GOLD = '#C9A96E';
const TILE = 120; // dp — matches app.json splash imageWidth (the PNG's 120-unit canvas)
const MIN_VISIBLE_MS = 650;
const HALO = 320;

type Props = {
  done: boolean; // boot finished → play the exit and call onExited
  error?: string | null; // boot failed → show retry
  message?: string; // context line, e.g. "Opening Aster Retail"
  fontsReady: boolean;
  onRetry: () => void;
  onLayout?: () => void;
  onExited: () => void;
};

const MARK = 'M60 58 L96 42 L60 26 L24 42 Z';
const MID = 'M60 68 L96 52 L60 36 L24 52 Z';
const BACK = 'M60 78 L96 62 L60 46 L24 62 Z';
const BASE = 'M24 72 L60 88 L96 72';

// Same transform as the splash PNG: mark scaled to 50% of the canvas, centred.
const K = 60 / 72;
const placed = `translate(60 60) scale(${K}) translate(-60 -57)`;

function Layer({ children, style }: { children: React.ReactNode; style?: object }) {
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      <Svg width={TILE} height={TILE} viewBox="0 0 120 120">
        <Defs>
          <SvgGradient id="gold" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#F6E5BD" />
            <Stop offset="1" stopColor="#B8925A" />
          </SvgGradient>
        </Defs>
        {children}
      </Svg>
    </Animated.View>
  );
}

export function LaunchScreen({ done, error, message, fontsReady, onRetry, onLayout, onExited }: Props) {
  const reduceMotion = useReducedMotion();
  const breathe = useSharedValue(0); // 0..1 loop: layers fan apart and settle
  const glow = useSharedValue(0); // 0..1 loop: halo pulse
  const intro = useSharedValue(0); // 0→1 once: text + progress appear
  const exit = useSharedValue(0); // 0→1 once: zoom + fade away
  const [floorPassed, setFloorPassed] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setFloorPassed(true), MIN_VISIBLE_MS);
    intro.set(withDelay(120, withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) })));
    if (!reduceMotion) {
      const ease = Easing.inOut(Easing.sin);
      breathe.set(withRepeat(withSequence(withTiming(1, { duration: 900, easing: ease }), withTiming(0, { duration: 900, easing: ease })), -1));
      glow.set(withRepeat(withTiming(1, { duration: 1800, easing: ease }), -1, true));
    }
    return () => clearTimeout(t);
  }, [reduceMotion, breathe, glow, intro]);

  const leaving = done && floorPassed && !error;
  useEffect(() => {
    if (!leaving) return;
    const duration = reduceMotion ? 150 : 360;
    exit.set(
      withTiming(1, { duration, easing: Easing.inOut(Easing.cubic) }, (finished) => {
        if (finished) scheduleOnRN(onExited);
      }),
    );
    // Safety net: the launch screen must never outstay boot, even if an animation callback is dropped.
    const fallback = setTimeout(onExited, duration + 400);
    return () => clearTimeout(fallback);
  }, [leaving, exit, onExited, reduceMotion]);

  const rootStyle = useAnimatedStyle(() => ({ opacity: 1 - exit.get() }));
  const tileStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(exit.get(), [0, 1], [1, 1.12]) }],
  }));
  const topStyle = useAnimatedStyle(() => ({ transform: [{ translateY: breathe.get() * -7 }] }));
  const midStyle = useAnimatedStyle(() => ({ transform: [{ translateY: breathe.get() * -3 }] }));
  const backStyle = useAnimatedStyle(() => ({ transform: [{ translateY: breathe.get() * 1.5 }] }));
  const baseStyle = useAnimatedStyle(() => ({ transform: [{ translateY: breathe.get() * 4 }] }));
  const haloStyle = useAnimatedStyle(() => ({
    opacity: interpolate(glow.get(), [0, 1], [0.45, 1]) * (1 - exit.get()),
    transform: [{ scale: interpolate(glow.get(), [0, 1], [0.9, 1.08]) }],
  }));
  const textStyle = useAnimatedStyle(() => ({
    opacity: intro.get() * (1 - exit.get()),
    transform: [{ translateY: interpolate(intro.get(), [0, 1], [8, 0]) }],
  }));

  const font = (w: '600' | '800') =>
    fontsReady ? { fontFamily: w === '800' ? 'PlusJakartaSans_800ExtraBold' : 'PlusJakartaSans_600SemiBold' } : { fontWeight: w };

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.root, rootStyle]}
      onLayout={onLayout}
      accessibilityRole="progressbar"
      accessibilityLabel={error ? 'Nexora failed to start' : 'Nexora is loading'}>
      <View style={styles.center}>
        <Animated.View pointerEvents="none" style={[styles.halo, haloStyle]}>
          <Svg width={HALO} height={HALO}>
            <Defs>
              <RadialGradient id="halo" cx="50%" cy="50%" r="50%">
                <Stop offset="0" stopColor={GOLD} stopOpacity={0.55} />
                <Stop offset="0.45" stopColor={GOLD} stopOpacity={0.16} />
                <Stop offset="1" stopColor={GOLD} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Circle cx={HALO / 2} cy={HALO / 2} r={HALO / 2} fill="url(#halo)" />
          </Svg>
        </Animated.View>
        <Animated.View style={[styles.tileWrap, tileStyle]}>
          <View style={styles.tile}>
            <LinearGradient colors={['#262D3D', '#07090D']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          </View>
          <Layer style={backStyle}>
            <Path d={BACK} transform={placed} fill={GOLD} opacity={0.32} />
          </Layer>
          <Layer style={midStyle}>
            <Path d={MID} transform={placed} fill={GOLD} opacity={0.55} />
          </Layer>
          <Layer style={topStyle}>
            <Path d={MARK} transform={placed} fill="url(#gold)" />
          </Layer>
          <Layer style={baseStyle}>
            <Path d={BASE} transform={placed} fill="none" stroke="url(#gold)" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
          </Layer>
        </Animated.View>
      </View>

      <Animated.View style={[styles.footer, textStyle]}>
        <Text style={[styles.word, font('800')]}>NEXORA</Text>
        {error ? (
          <>
            <Text style={[styles.caption, font('600')]} accessibilityRole="alert">
              {error}
            </Text>
            <Pressable onPress={onRetry} accessibilityRole="button" accessibilityLabel="Try again" style={({ pressed }) => [styles.retry, pressed && { opacity: 0.8 }]}>
              <Text style={[styles.retryText, font('800')]}>Try again</Text>
            </Pressable>
          </>
        ) : (
          <>
            <Text style={[styles.caption, font('600')]} numberOfLines={1}>
              {message ?? 'Preparing your workspace…'}
            </Text>
            <Progress active={!reduceMotion} />
          </>
        )}
      </Animated.View>
    </Animated.View>
  );
}

/** Indeterminate hairline: a champagne segment gliding along a faint track. */
function Progress({ active }: { active: boolean }) {
  const x = useSharedValue(0);
  useEffect(() => {
    if (active) x.set(withRepeat(withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.quad) }), -1));
  }, [active, x]);
  const seg = useAnimatedStyle(() => ({ transform: [{ translateX: interpolate(x.get(), [0, 1], [-48, 132]) }] }));
  return (
    <View style={styles.track}>
      <Animated.View style={[styles.segment, active ? seg : { width: 132 }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: BG, zIndex: 1000, elevation: 1000 },
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute', width: HALO, height: HALO },
  tileWrap: { width: TILE, height: TILE },
  tile: { position: 'absolute', left: 6, top: 6, right: 6, bottom: 6, borderRadius: 28, overflow: 'hidden' },
  footer: { position: 'absolute', left: 24, right: 24, bottom: '18%', alignItems: 'center', gap: 10 },
  word: { color: '#F3E7CF', fontSize: 15, letterSpacing: 6 },
  caption: { color: 'rgba(243,231,207,0.62)', fontSize: 13, textAlign: 'center' },
  track: { width: 132, height: 2, borderRadius: 1, backgroundColor: 'rgba(201,169,110,0.18)', overflow: 'hidden', marginTop: 6 },
  segment: { width: 48, height: 2, borderRadius: 1, backgroundColor: GOLD },
  retry: { marginTop: 8, paddingHorizontal: 22, paddingVertical: 11, borderRadius: 999, backgroundColor: GOLD },
  retryText: { color: '#14110B', fontSize: 14 },
});
