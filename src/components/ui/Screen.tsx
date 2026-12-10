import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeProvider';
import { PressableScale } from './Pressable';
import { T } from './Text';

export const CONTENT_MAX_WIDTH = 720;

export function Screen({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  // On tablets / wide windows the content stays a centred, phone-like column instead of stretching.
  return (
    <View style={{ flex: 1, backgroundColor: t.colors.bg }}>
      <View style={[{ flex: 1, width: '100%', maxWidth: CONTENT_MAX_WIDTH, alignSelf: 'center' }, style]}>{children}</View>
    </View>
  );
}

/** Large-title page header with optional back button and right action. */
export function PageHeader({
  title, subtitle, back, right, overline,
}: { title: string; subtitle?: string; back?: boolean; right?: React.ReactNode; overline?: string }) {
  const insets = useSafeAreaInsets();
  const t = useTheme();
  return (
    <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
      <View style={styles.topRow}>
        {back ? (
          <PressableScale
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/(app)/(tabs)'))}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={8}
            style={[styles.iconBtn, { backgroundColor: t.colors.card }, t.shadow.card]}>
            <Ionicons name="chevron-back" size={22} color={t.colors.text} />
          </PressableScale>
        ) : (
          <View />
        )}
        {right}
      </View>
      {overline && (
        <T variant="overline" tone="primary" style={{ marginTop: back ? 14 : 4 }}>
          {overline}
        </T>
      )}
      <T variant="display" style={{ marginTop: overline ? 2 : back ? 14 : 4 }} accessibilityRole="header">
        {title}
      </T>
      {subtitle && (
        <T variant="body" tone="muted" style={{ marginTop: 2 }}>
          {subtitle}
        </T>
      )}
    </View>
  );
}

export function IconButton({
  icon, onPress, label, tone = 'card',
}: { icon: keyof typeof Ionicons.glyphMap; onPress: () => void; label: string; tone?: 'card' | 'primary' | 'glass' }) {
  const t = useTheme();
  const bg = tone === 'primary' ? t.brand.primary : tone === 'glass' ? 'rgba(255,255,255,0.16)' : t.colors.card;
  const fg = tone === 'primary' ? t.colors.onPrimary : tone === 'glass' ? '#FFFFFF' : t.colors.text;
  return (
    <PressableScale
      onPress={onPress}
      haptic
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={[styles.iconBtn, { backgroundColor: bg }, tone === 'card' && t.shadow.card]}>
      <Ionicons name={icon} size={20} color={fg} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 20, paddingBottom: 12 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44 },
  iconBtn: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
