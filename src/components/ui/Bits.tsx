import { Ionicons } from '@expo/vector-icons';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { PressableScale } from './Pressable';
import { T } from './Text';

export function Card({ children, style, onPress }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const t = useTheme();
  const base = [{ backgroundColor: t.colors.card, borderRadius: t.radius.lg, padding: 16 }, t.shadow.card, style];
  if (!onPress) return <View style={base}>{children}</View>;
  return (
    <PressableScale onPress={onPress} style={base} accessibilityRole="button">
      {children}
    </PressableScale>
  );
}

type Tone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'secondary';

export function Badge({ label, tone = 'neutral', icon }: { label: string; tone?: Tone; icon?: keyof typeof Ionicons.glyphMap }) {
  const t = useTheme();
  const map: Record<Tone, [string, string]> = {
    neutral: [t.colors.divider, t.colors.textMuted],
    primary: [t.colors.primarySoft, t.colors.primaryInk],
    secondary: [t.colors.secondarySoft, t.colors.primaryInk],
    success: [t.colors.successSoft, t.colors.success],
    warning: [t.colors.warningSoft, t.colors.warning],
    danger: [t.colors.dangerSoft, t.colors.danger],
    info: [t.colors.infoSoft, t.colors.info],
  };
  const [bg, fg] = map[tone];
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      {icon && <Ionicons name={icon} size={12} color={fg} />}
      <T variant="label" color={fg} style={{ fontSize: 12 }}>
        {label}
      </T>
    </View>
  );
}

export function Avatar({ name, size = 40, color }: { name: string; size?: number; color?: string }) {
  const t = useTheme();
  const initials = name.split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  const bg = color ?? t.colors.primaryMuted;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2.6, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <T variant="label" color={t.colors.primaryInk} style={{ fontSize: size * 0.36 }}>
        {initials}
      </T>
    </View>
  );
}

/** Horizontal filter chips. */
export function Chips<V extends string>({
  options, value, onChange, style,
}: { options: { value: V; label: string }[]; value: V; onChange: (v: V) => void; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[{ gap: 8, paddingHorizontal: 20 }, style]}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <PressableScale
            key={o.value}
            haptic
            onPress={() => onChange(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={[styles.chip, { backgroundColor: active ? t.brand.primary : t.colors.card, borderColor: active ? t.brand.primary : t.colors.border }]}>
            <T variant="label" color={active ? t.colors.onPrimary : t.colors.textMuted}>
              {o.label}
            </T>
          </PressableScale>
        );
      })}
    </ScrollView>
  );
}

/** Segmented control (e.g. task status). */
export function Segmented<V extends string>({
  options, value, onChange, disabled,
}: { options: { value: V; label: string }[]; value: V; onChange: (v: V) => void; disabled?: boolean }) {
  const t = useTheme();
  return (
    <View style={[styles.segment, { backgroundColor: t.colors.primarySoft, opacity: disabled ? 0.6 : 1 }]}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <PressableScale
            key={o.value}
            haptic
            disabled={disabled}
            onPress={() => onChange(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={[styles.segmentItem, active && [{ backgroundColor: t.colors.card }, t.shadow.card]]}>
            <T variant="label" color={active ? t.colors.primaryInk : t.colors.textMuted} numberOfLines={1}>
              {o.label}
            </T>
          </PressableScale>
        );
      })}
    </View>
  );
}

export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.section}>
      <T variant="heading">{title}</T>
      {action && (
        <PressableScale onPress={onAction} accessibilityRole="button" hitSlop={10}>
          <T variant="label" tone="primary">
            {action}
          </T>
        </PressableScale>
      )}
    </View>
  );
}

export function ListRow({
  icon, title, subtitle, onPress, right, danger,
}: {
  icon: keyof typeof Ionicons.glyphMap; title: string; subtitle?: string; onPress?: () => void; right?: React.ReactNode; danger?: boolean;
}) {
  const t = useTheme();
  return (
    <PressableScale onPress={onPress} disabled={!onPress} scaleTo={0.985} accessibilityRole="button" style={styles.row}>
      <View style={[styles.rowIcon, { backgroundColor: danger ? t.colors.dangerSoft : t.colors.primarySoft }]}>
        <Ionicons name={icon} size={20} color={danger ? t.colors.danger : t.colors.primaryInk} />
      </View>
      <View style={{ flex: 1 }}>
        <T variant="bodyStrong" tone={danger ? 'danger' : 'default'}>
          {title}
        </T>
        {subtitle && (
          <T variant="caption" tone="subtle" numberOfLines={2}>
            {subtitle}
          </T>
        )}
      </View>
      {right ?? (onPress && <Ionicons name="chevron-forward" size={18} color={t.colors.textSubtle} />)}
    </PressableScale>
  );
}

export function Divider() {
  const t = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: t.colors.border, marginLeft: 68 }} />;
}

const styles = StyleSheet.create({
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, alignSelf: 'flex-start' },
  chip: { paddingHorizontal: 16, height: 38, borderRadius: 999, borderWidth: 1, justifyContent: 'center' },
  segment: { flexDirection: 'row', padding: 4, borderRadius: 14, gap: 4 },
  segmentItem: { flex: 1, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  section: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 },
  rowIcon: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
});
