import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CompanyLogo, NexoraMark } from '@/components/brand/Logos';
import { PressableScale } from '@/components/ui/Pressable';
import { Input } from '@/components/ui/Input';
import { T } from '@/components/ui/Text';
import { api, ApiError } from '@/lib/api';
import type { Company } from '@/lib/types';
import { useSession } from '@/state/session';

const GOLD = '#C9A96E';

export default function SelectCompany() {
  const insets = useSafeAreaInsets();
  const selectCompany = useSession((s) => s.selectCompany);
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<string>();
  const [checking, setChecking] = useState(false);

  const companies = useQuery({
    queryKey: ['public', 'companies'],
    queryFn: () => api<{ data: Company[] }>('/v1/companies', { auth: false }).then((r) => r.data),
  });

  const choose = async (c: Company) => {
    await selectCompany(c);
    router.push('/login');
  };

  const submitCode = async () => {
    const value = code.trim();
    if (!/^[A-Za-z0-9]{3,12}$/.test(value)) {
      setCodeError('Company codes are 3–12 letters or numbers.');
      return;
    }
    setChecking(true);
    setCodeError(undefined);
    try {
      const r = await api<{ data: Company }>(`/v1/companies/${encodeURIComponent(value)}`, { auth: false });
      await choose(r.data);
    } catch (e) {
      setCodeError(e instanceof ApiError ? e.message : 'Something went wrong.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#07090D' }}>
      <StatusBar style="light" />
      <LinearGradient colors={['#1A2030', '#0B0E14', '#07090D']} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} />
      {/* soft champagne glow */}
      <View style={styles.glow} pointerEvents="none" />

      <KeyboardAwareScrollView
        bottomOffset={24}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: insets.top + 36, paddingBottom: insets.bottom + 32, paddingHorizontal: 22 }}>
        <Animated.View entering={FadeInUp.duration(500)} style={{ alignItems: 'center' }}>
          <NexoraMark size={76} />
          <T variant="overline" color={GOLD} style={{ marginTop: 18, letterSpacing: 6, fontSize: 13 }}>
            NEXORA
          </T>
          <T variant="display" color="#FFFFFF" align="center" style={{ marginTop: 10 }}>
            Choose your company
          </T>
          <T variant="body" color="rgba(255,255,255,0.6)" align="center" style={{ marginTop: 6, maxWidth: 320 }}>
            One platform for every organization. Enter your company code or pick it from the list.
          </T>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(120).duration(500)} style={styles.codeCard}>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
            <View style={{ flex: 1 }}>
              <Input
                dark
                icon="key-outline"
                placeholder="Company code"
                autoCapitalize="characters"
                autoCorrect={false}
                value={code}
                onChangeText={(v) => {
                  setCode(v);
                  setCodeError(undefined);
                }}
                onSubmitEditing={submitCode}
                returnKeyType="go"
                error={codeError}
                accessibilityLabel="Company code"
              />
            </View>
            <PressableScale
              haptic
              onPress={submitCode}
              disabled={checking}
              accessibilityRole="button"
              accessibilityLabel="Continue with company code"
              style={styles.goBtn}>
              {checking ? <ActivityIndicator color="#0E1116" /> : <Ionicons name="arrow-forward" size={22} color="#0E1116" />}
            </PressableScale>
          </View>
        </Animated.View>

        <View style={styles.dividerRow}>
          <View style={styles.line} />
          <T variant="overline" color="rgba(255,255,255,0.45)">
            or select a company
          </T>
          <View style={styles.line} />
        </View>

        {companies.isPending ? (
          <View style={{ gap: 12 }}>
            {[0, 1, 2].map((i) => (
              <View key={i} style={[styles.companyCard, { opacity: 0.5 - i * 0.12 }]}>
                <View style={[styles.skel, { width: 52, height: 52, borderRadius: 14 }]} />
                <View style={{ flex: 1, gap: 8 }}>
                  <View style={[styles.skel, { width: '60%', height: 14 }]} />
                  <View style={[styles.skel, { width: '40%', height: 11 }]} />
                </View>
              </View>
            ))}
          </View>
        ) : companies.isError ? (
          <View style={styles.message}>
            <Ionicons name="cloud-offline-outline" size={28} color={GOLD} />
            <T variant="bodyStrong" color="#FFFFFF" align="center">
              {"Couldn't load companies"}
            </T>
            <T variant="caption" color="rgba(255,255,255,0.6)" align="center">
              {(companies.error as ApiError).message}
            </T>
            <PressableScale onPress={() => companies.refetch()} style={styles.retry} accessibilityRole="button">
              <T variant="label" color="#0E1116">
                Try again
              </T>
            </PressableScale>
          </View>
        ) : companies.data.length === 0 ? (
          <View style={styles.message}>
            <Ionicons name="business-outline" size={28} color={GOLD} />
            <T variant="bodyStrong" color="#FFFFFF">
              No companies yet
            </T>
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            {companies.data.map((c, i) => (
              <Animated.View key={c.id} entering={FadeInDown.delay(200 + i * 70).duration(450)}>
                <PressableScale haptic onPress={() => choose(c)} accessibilityRole="button" accessibilityLabel={`Select ${c.name}`} style={styles.companyCard}>
                  <CompanyLogo company={c} size={52} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <T variant="subheading" color="#FFFFFF" numberOfLines={1}>
                      {c.name}
                    </T>
                    <T variant="caption" color="rgba(255,255,255,0.55)" numberOfLines={1}>
                      {c.industry}
                    </T>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 8 }}>
                      {[c.branding.primary, c.branding.secondary, c.branding.accent].map((col, k) => (
                        <View key={k} style={[styles.swatch, { backgroundColor: col }]} />
                      ))}
                      <View style={[styles.codePill, { marginLeft: 4 }]}>
                        <T variant="label" color={GOLD} style={{ fontSize: 10, letterSpacing: 1 }}>
                          {c.code}
                        </T>
                      </View>
                    </View>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color="rgba(255,255,255,0.4)" />
                </PressableScale>
              </Animated.View>
            ))}
          </View>
        )}

        <T variant="caption" color="rgba(255,255,255,0.35)" align="center" style={{ marginTop: 28 }}>
          Your choice is remembered on this device.
        </T>
      </KeyboardAwareScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  glow: {
    position: 'absolute', top: -140, alignSelf: 'center', width: 380, height: 380, borderRadius: 190,
    backgroundColor: GOLD, opacity: 0.09,
  },
  codeCard: {
    marginTop: 30, padding: 16, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)',
  },
  goBtn: { width: 54, height: 54, borderRadius: 16, backgroundColor: GOLD, alignItems: 'center', justifyContent: 'center' },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 24 },
  line: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,255,255,0.16)' },
  companyCard: {
    flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)',
  },
  swatch: { width: 14, height: 14, borderRadius: 5, borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  codePill: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, backgroundColor: 'rgba(201,169,110,0.12)' },
  skel: { backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 6 },
  message: { alignItems: 'center', gap: 8, paddingVertical: 28 },
  retry: { marginTop: 8, backgroundColor: GOLD, borderRadius: 12, paddingHorizontal: 18, paddingVertical: 10 },
});
