import { Ionicons } from '@expo/vector-icons';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { LinearTransition, FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressableScale } from '@/components/ui/Pressable';
import { T } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';

const ICONS: Record<string, [keyof typeof Ionicons.glyphMap, keyof typeof Ionicons.glyphMap]> = {
  index: ['home', 'home-outline'],
  items: ['grid', 'grid-outline'],
  wishlist: ['heart', 'heart-outline'],
  reports: ['stats-chart', 'stats-chart-outline'],
  manage: ['briefcase', 'briefcase-outline'],
  profile: ['person-circle', 'person-circle-outline'],
};

/** Floating, brand-tinted tab bar. Active tab expands into a pill with its label. */
export function TabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const visible = state.routes.filter((r) => {
    const opts = descriptors[r.key].options as { href?: unknown };
    return opts.href !== null;
  });

  // The active tab shows its label only when there is room for it next to the other icons
  // (each icon needs 50dp); on narrow phones with many tabs it stays an icon pill.
  const room = Math.min(width, 420) - 28 - 14 - (visible.length - 1) * 50;
  const showLabel = room >= 120;

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      <View style={[styles.bar, { backgroundColor: t.colors.card, borderColor: t.colors.border }, t.shadow.float]}>
        {visible.map((route) => {
          const focused = state.routes[state.index]?.key === route.key;
          const { options } = descriptors[route.key];
          const label = (options.title ?? route.name) as string;
          const [on, off] = ICONS[route.name] ?? ['ellipse', 'ellipse-outline'];
          return (
            <PressableScale
              key={route.key}
              haptic
              scaleTo={0.92}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}
              onPress={() => {
                const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!focused && !e.defaultPrevented) navigateToTab(route.key);
              }}
              style={{ flexGrow: focused ? 1 : 0 }}>
              <Animated.View
                layout={LinearTransition.springify().damping(18).stiffness(180)}
                style={[styles.tab, focused && { backgroundColor: t.colors.primarySoft }]}>
                <Ionicons name={focused ? on : off} size={22} color={focused ? t.colors.primaryInk : t.colors.textSubtle} />
                {focused && showLabel && (
                  <Animated.View entering={FadeIn.duration(180)} style={{ flexShrink: 1 }}>
                    <T variant="label" color={t.colors.primaryInk} numberOfLines={1}>
                      {label}
                    </T>
                  </Animated.View>
                )}
              </Animated.View>
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 14, alignItems: 'center' },
  bar: { width: '100%', maxWidth: 420, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 26, padding: 7, borderWidth: StyleSheet.hairlineWidth, gap: 2 },
  tab: { height: 48, minWidth: 48, borderRadius: 19, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 13 },
});
