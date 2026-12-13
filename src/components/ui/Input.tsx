import { Ionicons } from '@expo/vector-icons';
import { forwardRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { T } from './Text';

type Props = TextInputProps & {
  label?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  error?: string;
  hint?: string;
  secure?: boolean;
  dark?: boolean; // for the Nexora (dark) shell
};

export const Input = forwardRef<React.ComponentRef<typeof TextInput>, Props>(function Input(
  { label, icon, error, hint, secure, dark, style, onFocus, onBlur, multiline, ...rest },
  ref,
) {
  const t = useTheme();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);

  const borderColor = error ? t.colors.danger : focused ? (dark ? t.brand.secondary : t.brand.primary) : dark ? 'rgba(255,255,255,0.12)' : t.colors.border;
  const bg = dark ? 'rgba(255,255,255,0.06)' : '#FFFFFF';
  const fg = dark ? '#FFFFFF' : t.colors.text;
  const iconColor = focused ? (dark ? t.brand.secondary : t.colors.primaryInk) : dark ? 'rgba(255,255,255,0.5)' : t.colors.textSubtle;

  return (
    <View style={{ gap: 6 }}>
      {label && (
        <T variant="label" color={dark ? 'rgba(255,255,255,0.75)' : t.colors.textMuted}>
          {label}
        </T>
      )}
      {/* collapsable={false}: on Android the focus shadow would otherwise move the TextInput to a new
          native parent, which drops focus and closes the keyboard as soon as it opens. */}
      <View
        collapsable={false}
        style={[
          styles.field,
          { borderColor, backgroundColor: bg, minHeight: multiline ? 110 : 54, alignItems: multiline ? 'flex-start' : 'center' },
          focused && !dark && { shadowColor: t.brand.primary, shadowOpacity: 0.12, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
        ]}>
        {icon && <Ionicons name={icon} size={19} color={iconColor} style={multiline ? { marginTop: 14 } : undefined} />}
        <TextInput
          ref={ref}
          placeholderTextColor={dark ? 'rgba(255,255,255,0.38)' : t.colors.textSubtle}
          selectionColor={dark ? t.brand.secondary : t.brand.primary}
          secureTextEntry={secure && hidden}
          multiline={multiline}
          maxFontSizeMultiplier={1.3}
          {...rest}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[
            styles.input,
            { color: fg, fontFamily: t.fonts.medium, textAlignVertical: multiline ? 'top' : 'center', paddingTop: multiline ? 14 : 0 },
            style,
          ]}
        />
        {secure && (
          <Pressable
            onPress={() => setHidden((h) => !h)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}>
            <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={20} color={iconColor} />
          </Pressable>
        )}
      </View>
      {error ? (
        <T variant="caption" tone="danger">
          {error}
        </T>
      ) : hint ? (
        <T variant="caption" color={dark ? 'rgba(255,255,255,0.5)' : t.colors.textSubtle}>
          {hint}
        </T>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  field: { flexDirection: 'row', gap: 10, borderWidth: 1.5, borderRadius: 16, paddingHorizontal: 16 },
  input: { flex: 1, minWidth: 0, fontSize: 15, minHeight: 50, outlineWidth: 0 }, // outline: web only; the field border already shows focus
});
