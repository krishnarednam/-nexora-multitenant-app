import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CompanyLogo } from '@/components/brand/Logos';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { PressableScale } from '@/components/ui/Pressable';
import { T } from '@/components/ui/Text';
import { ApiError } from '@/lib/api';
import { useSession } from '@/state/session';
import { useTheme } from '@/theme/ThemeProvider';

export default function Login() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const company = useSession((s) => s.company);
  const signIn = useSession((s) => s.signIn);
  const switchCompany = useSession((s) => s.switchCompany);
  const passwordRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);

  if (!company) return null;

  const submit = async () => {
    const next: typeof errors = {};
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) next.email = 'Enter a valid email address.';
    if (!password) next.password = 'Enter your password.';
    setErrors(next);
    if (next.email || next.password) return;
    setBusy(true);
    try {
      await signIn(email.trim(), password);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      // The route guard moves us into the app automatically.
    } catch (e) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
      const err = e instanceof ApiError ? e : null;
      setErrors({
        form: err?.message ?? 'Something went wrong.',
        email: err?.fields?.email,
        password: err?.fields?.password,
      });
    } finally {
      setBusy(false);
    }
  };

  const changeCompany = async () => {
    await switchCompany();
    router.replace('/select-company');
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.colors.bg }}>
      <StatusBar style="light" />
      <KeyboardAwareScrollView bottomOffset={24} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + 24 }}>
        <LinearGradient
          colors={[t.colors.heroFrom, t.brand.primary, t.colors.heroTo]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.hero, { paddingTop: insets.top + 12 }]}>
          <View style={[styles.orb, { backgroundColor: t.brand.secondary }]} />
          <View style={[styles.orbSmall, { backgroundColor: t.brand.accent }]} />
          <PressableScale onPress={changeCompany} accessibilityRole="button" accessibilityLabel="Change company" style={styles.changeBtn}>
            <Ionicons name="swap-horizontal" size={16} color="#FFFFFF" />
            <T variant="label" color="#FFFFFF">
              Change company
            </T>
          </PressableScale>

          <Animated.View entering={FadeInUp.duration(500)} style={{ alignItems: 'center', marginTop: 18 }}>
            <View style={styles.logoRing}>
              <CompanyLogo company={company} size={78} />
            </View>
            <T variant="title" color={t.colors.onPrimary} align="center" style={{ marginTop: 16 }}>
              {company.name}
            </T>
            {company.tagline && (
              <T variant="body" color={t.colors.onPrimary} align="center" style={{ opacity: 0.75, marginTop: 4 }}>
                {company.tagline}
              </T>
            )}
          </Animated.View>
        </LinearGradient>

        <Animated.View entering={FadeInDown.delay(100).duration(500)} style={[styles.card, t.shadow.float, { backgroundColor: t.colors.card }]}>
          <T variant="title">Welcome back</T>
          <T variant="body" tone="muted" style={{ marginTop: 4, marginBottom: 20 }}>
            Sign in to your {company.name} account
          </T>

          {errors.form && (
            <Animated.View entering={FadeInDown.duration(200)} style={[styles.formError, { backgroundColor: t.colors.dangerSoft }]}>
              <Ionicons name="alert-circle" size={18} color={t.colors.danger} />
              <T variant="caption" tone="danger" style={{ flex: 1 }}>
                {errors.form}
              </T>
            </Animated.View>
          )}

          <View style={{ gap: 16 }}>
            <Input
              label="Email"
              icon="mail-outline"
              placeholder="you@company.com"
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              textContentType="username"
              value={email}
              onChangeText={(v) => {
                setEmail(v);
                setErrors((e) => ({ ...e, email: undefined, form: undefined }));
              }}
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
              error={errors.email}
            />
            <Input
              ref={passwordRef}
              label="Password"
              icon="lock-closed-outline"
              placeholder="Your password"
              secure
              autoComplete="password"
              textContentType="password"
              value={password}
              onChangeText={(v) => {
                setPassword(v);
                setErrors((e) => ({ ...e, password: undefined, form: undefined }));
              }}
              returnKeyType="go"
              onSubmitEditing={submit}
              error={errors.password}
            />
          </View>

          <Button title="Sign in" iconRight="arrow-forward" onPress={submit} loading={busy} size="lg" full style={{ marginTop: 24 }} />

          <View style={[styles.note, { backgroundColor: t.colors.primarySoft }]}>
            <Ionicons name="shield-checkmark-outline" size={16} color={t.colors.primaryInk} />
            <T variant="caption" tone="muted" style={{ flex: 1 }}>
              Accounts are private to {company.name}. Your session stays signed in until you sign out.
            </T>
          </View>
        </Animated.View>

        <T variant="caption" tone="subtle" align="center" style={{ marginTop: 'auto', paddingTop: 20 }}>
          Company code {company.code} · Powered by Nexora
        </T>
      </KeyboardAwareScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { paddingHorizontal: 20, paddingBottom: 72, borderBottomLeftRadius: 36, borderBottomRightRadius: 36, overflow: 'hidden' },
  orb: { position: 'absolute', width: 260, height: 260, borderRadius: 130, top: -90, right: -80, opacity: 0.22 },
  orbSmall: { position: 'absolute', width: 140, height: 140, borderRadius: 70, bottom: -40, left: -30, opacity: 0.25 },
  changeBtn: {
    alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 36,
    borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.16)',
  },
  logoRing: { padding: 6, borderRadius: 30, backgroundColor: 'rgba(255,255,255,0.18)' },
  card: { marginHorizontal: 18, marginTop: -44, borderRadius: 28, padding: 22 },
  formError: { flexDirection: 'row', gap: 8, alignItems: 'center', padding: 12, borderRadius: 14, marginBottom: 16 },
  note: { flexDirection: 'row', gap: 8, alignItems: 'center', padding: 12, borderRadius: 14, marginTop: 18 },
});
