import { Text as RNText, type TextProps, type TextStyle } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';

type Variant = 'display' | 'title' | 'heading' | 'subheading' | 'body' | 'bodyStrong' | 'caption' | 'label' | 'overline';

const sizes: Record<Variant, { size: number; line: number; weight: keyof ReturnType<typeof useTheme>['fonts']; spacing?: number }> = {
  display: { size: 30, line: 36, weight: 'extrabold', spacing: -0.6 },
  title: { size: 24, line: 30, weight: 'bold', spacing: -0.4 },
  heading: { size: 18, line: 24, weight: 'bold', spacing: -0.2 },
  subheading: { size: 16, line: 22, weight: 'semibold' },
  body: { size: 15, line: 22, weight: 'regular' },
  bodyStrong: { size: 15, line: 22, weight: 'semibold' },
  caption: { size: 13, line: 18, weight: 'medium' },
  label: { size: 13, line: 16, weight: 'semibold' },
  overline: { size: 11, line: 14, weight: 'bold', spacing: 1.2 },
};

export type TProps = TextProps & {
  variant?: Variant;
  color?: string;
  tone?: 'default' | 'muted' | 'subtle' | 'primary' | 'inverse' | 'danger' | 'success';
  align?: TextStyle['textAlign'];
};

export function T({ variant = 'body', color, tone = 'default', align, style, ...rest }: TProps) {
  const t = useTheme();
  const v = sizes[variant];
  const toneColor = {
    default: t.colors.text,
    muted: t.colors.textMuted,
    subtle: t.colors.textSubtle,
    primary: t.colors.primaryInk,
    inverse: '#FFFFFF',
    danger: t.colors.danger,
    success: t.colors.success,
  }[tone];
  return (
    <RNText
      maxFontSizeMultiplier={1.4}
      {...rest}
      style={[
        {
          fontFamily: t.fonts[v.weight],
          fontSize: v.size,
          lineHeight: v.line,
          letterSpacing: v.spacing ?? 0,
          color: color ?? toneColor,
          textAlign: align,
          textTransform: variant === 'overline' ? 'uppercase' : undefined,
        },
        style,
      ]}
    />
  );
}
