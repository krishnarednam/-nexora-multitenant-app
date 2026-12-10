import type { Branding } from '@/lib/types';
import { alpha, darken, lighten, mix, onColor, readableOn } from './color';

export const fonts = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;
export const radius = { sm: 10, md: 14, lg: 20, xl: 28, pill: 999 } as const;

/** Nexora's own identity: used before a company is chosen (picker, splash). */
export const NEXORA: Branding = {
  logoUrl: null,
  logoMark: 'nexora',
  primary: '#0E1116',
  secondary: '#C9A96E',
  accent: '#C9A96E',
  surface: '#F7F5F0',
};

export function buildTheme(b: Branding) {
  const bg = b.surface || '#F7F7F8';
  const text = '#14161C';
  const primaryInk = readableOn(b.primary, '#FFFFFF');
  return {
    brand: b,
    colors: {
      bg,
      card: '#FFFFFF',
      elevated: '#FFFFFF',
      text,
      textMuted: '#5B6170',
      textSubtle: '#8A8F9C',
      border: mix(b.primary, '#E7E8EC', 0.9),
      divider: alpha(text, 0.06),
      primary: b.primary,
      primaryInk, // brand colour safe for text on white
      onPrimary: onColor(b.primary),
      primarySoft: alpha(b.primary, 0.08),
      primaryMuted: alpha(b.primary, 0.16),
      secondary: b.secondary,
      onSecondary: onColor(b.secondary),
      secondarySoft: alpha(b.secondary, 0.18),
      accent: b.accent,
      heroFrom: lighten(b.primary, 0.12),
      heroTo: darken(b.primary, 0.35),
      success: '#1C8C63',
      successSoft: '#E3F4EC',
      warning: '#B7791F',
      warningSoft: '#FBF0DC',
      danger: '#C63D3D',
      dangerSoft: '#FBE7E7',
      info: '#3A63C9',
      infoSoft: '#E6ECFA',
      skeleton: mix(b.primary, '#ECEDF1', 0.9),
      overlay: 'rgba(10, 12, 16, 0.5)',
    },
    fonts,
    space,
    radius,
    shadow: {
      card: {
        shadowColor: darken(b.primary, 0.6),
        shadowOpacity: 0.07,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 8 },
        elevation: 3,
      },
      float: {
        shadowColor: darken(b.primary, 0.6),
        shadowOpacity: 0.16,
        shadowRadius: 24,
        shadowOffset: { width: 0, height: 12 },
        elevation: 10,
      },
    },
  };
}

export type Theme = ReturnType<typeof buildTheme>;
