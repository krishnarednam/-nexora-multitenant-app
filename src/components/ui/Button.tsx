import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { PressableScale } from './Pressable';
import { T } from './Text';

type Props = {
  title: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'light';
  size?: 'md' | 'lg' | 'sm';
  icon?: keyof typeof Ionicons.glyphMap;
  iconRight?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  full?: boolean;
  accessibilityLabel?: string;
};

export function Button({
  title, onPress, variant = 'primary', size = 'md', icon, iconRight, loading, disabled, style, full, accessibilityLabel,
}: Props) {
  const t = useTheme();
  const height = { sm: 38, md: 50, lg: 56 }[size];
  const inactive = disabled || loading;

  const fg = {
    primary: t.colors.onPrimary,
    secondary: t.colors.primaryInk,
    ghost: t.colors.primaryInk,
    danger: '#FFFFFF',
    light: t.brand.primary,
  }[variant];

  const content = (
    <View style={[styles.row, { height, paddingHorizontal: size === 'sm' ? 14 : 22 }]}>
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={size === 'sm' ? 16 : 19} color={fg} />}
          <T variant={size === 'sm' ? 'label' : 'bodyStrong'} color={fg}>
            {title}
          </T>
          {iconRight && <Ionicons name={iconRight} size={18} color={fg} />}
        </>
      )}
    </View>
  );

  return (
    <PressableScale
      onPress={onPress}
      disabled={inactive}
      haptic
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={[{ opacity: disabled ? 0.5 : 1, alignSelf: full ? 'stretch' : 'auto' }, style]}>
      {variant === 'primary' ? (
        <LinearGradient
          colors={[t.colors.heroFrom, t.brand.primary]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.base, t.shadow.card]}>
          {content}
        </LinearGradient>
      ) : (
        <View
          style={[
            styles.base,
            variant === 'secondary' && { backgroundColor: t.colors.primarySoft },
            variant === 'danger' && { backgroundColor: t.colors.danger },
            variant === 'light' && { backgroundColor: '#FFFFFF' },
          ]}>
          {content}
        </View>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: 16, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
});
