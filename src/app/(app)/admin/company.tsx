import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { Alert, StyleSheet, Switch, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { CompanyLogo } from '@/components/brand/Logos';
import { Badge, Card, Divider, ListRow, SectionTitle } from '@/components/ui/Bits';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { PressableScale } from '@/components/ui/Pressable';
import { PageHeader, Screen } from '@/components/ui/Screen';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorState } from '@/components/ui/States';
import { T } from '@/components/ui/Text';
import { useAdminMutation, useAdminQuery, useAdminTarget } from '@/lib/admin';
import { api, ApiError } from '@/lib/api';
import type { Company, Session } from '@/lib/types';
import { useCan, useSession } from '@/state/session';
import { darken, lighten, onColor } from '@/theme/color';
import { useTheme } from '@/theme/ThemeProvider';

type Settings = {
  company: Company;
  status: string;
  features: { key: string; name: string; description: string; enabled: boolean }[];
  can: { editProfile: boolean; editBranding: boolean; editFeatures: boolean };
};

const PRESETS = [
  { name: 'Burgundy', primary: '#7A1E3A', secondary: '#E8C9A0' },
  { name: 'Deep teal', primary: '#0F3D3E', secondary: '#D4A84B' },
  { name: 'Royal plum', primary: '#2E1A5E', secondary: '#9F8CF0' },
  { name: 'Midnight', primary: '#14213D', secondary: '#FCA311' },
  { name: 'Forest', primary: '#1B4332', secondary: '#B7E4C7' },
  { name: 'Graphite', primary: '#2B2D42', secondary: '#EF8354' },
];

const HEX = /^#[0-9A-Fa-f]{6}$/;

export default function CompanySettings() {
  const t = useTheme();
  const can = useCan();
  const { foreign, companyId, companyName } = useAdminTarget();
  const updateSession = useSession((s) => s.updateSession);
  const s = useAdminQuery<Settings>('company', '/v1/admin/company');

  // Form fields show the server value until the admin edits them (no effect-driven syncing).
  const [draft, setDraft] = useState<Partial<Record<'tagline' | 'singular' | 'plural' | 'primary' | 'secondary', string>>>({});
  const c = s.data?.company;
  const tagline = draft.tagline ?? c?.tagline ?? '';
  const singular = draft.singular ?? c?.itemLabel.singular ?? '';
  const plural = draft.plural ?? c?.itemLabel.plural ?? '';
  const primary = draft.primary ?? c?.branding.primary ?? '';
  const secondary = draft.secondary ?? c?.branding.secondary ?? '';
  const setTagline = (v: string) => setDraft((d) => ({ ...d, tagline: v }));
  const setSingular = (v: string) => setDraft((d) => ({ ...d, singular: v }));
  const setPlural = (v: string) => setDraft((d) => ({ ...d, plural: v }));
  const setPrimary = (v: string) => setDraft((d) => ({ ...d, primary: v }));
  const setSecondary = (v: string) => setDraft((d) => ({ ...d, secondary: v }));

  /** Re-theme the running app when the current company changed. */
  const refreshOwnSession = async () => {
    if (foreign) return;
    const r = await api<{ session: Session }>('/v1/me/session');
    updateSession(r.session);
  };

  const onError = (e: unknown) => Alert.alert('Could not save', e instanceof ApiError ? e.message : 'Please try again.');

  const saveProfile = useAdminMutation<void>('company', (_v, q) =>
    api('/v1/admin/company/profile', { method: 'PATCH', query: q, body: { tagline, itemSingular: singular, itemPlural: plural } }),
  );
  const saveBranding = useAdminMutation<void>('company', (_v, q) =>
    api('/v1/admin/company/branding', {
      method: 'PATCH',
      query: q,
      body: { primary, secondary, accent: lighten(primary, 0.25), surface: lighten(primary, 0.95) },
    }),
  );
  const toggleFeature = useAdminMutation<{ key: string; on: boolean }>('company', ({ key, on }, q) =>
    api('/v1/admin/company/features', { method: 'PATCH', query: q, body: { [key]: on } }),
  );

  const validColors = HEX.test(primary) && HEX.test(secondary);

  return (
    <Screen>
      <KeyboardAwareScrollView contentContainerStyle={{ paddingBottom: 48 }} keyboardShouldPersistTaps="handled" bottomOffset={24}>
        <PageHeader back overline={foreign ? 'Platform · managing' : 'Administration'} title={companyName ?? 'Company settings'} />
        {s.isPending ? (
          <View style={{ paddingHorizontal: 20, gap: 12 }}>
            <Skeleton h={150} r={22} />
            <Skeleton h={220} r={22} />
          </View>
        ) : s.isError ? (
          <ErrorState error={s.error} onRetry={() => s.refetch()} />
        ) : (
          <View style={{ paddingHorizontal: 20, gap: 24 }}>
            {/* Live preview of the brand being edited */}
            <LinearGradient colors={validColors ? [lighten(primary, 0.12), primary, darken(primary, 0.35)] : [t.brand.primary, t.brand.primary]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.preview}>
              <CompanyLogo company={{ name: s.data.company.name, branding: { ...s.data.company.branding, primary: validColors ? primary : t.brand.primary } }} size={52} />
              <View style={{ flex: 1 }}>
                <T variant="heading" color={validColors ? onColor(primary) : '#fff'}>
                  {s.data.company.name}
                </T>
                <T variant="caption" color={validColors ? onColor(primary) : '#fff'} style={{ opacity: 0.8 }}>
                  {tagline || s.data.company.industry}
                </T>
              </View>
              {validColors && (
                <View style={[styles.pill, { backgroundColor: secondary }]}>
                  <T variant="label" color={onColor(secondary)} style={{ fontSize: 11 }}>
                    {plural || 'Items'}
                  </T>
                </View>
              )}
              {s.data.status !== 'active' && <Badge label="Inactive" tone="danger" />}
            </LinearGradient>

            {foreign && (
              <Card style={{ paddingVertical: 4 }}>
                {can('users.read') && <ListRow icon="people-outline" title="Users" onPress={() => router.push({ pathname: '/admin/users', params: { companyId, companyName } })} />}
                <Divider />
                <ListRow icon="id-card-outline" title="Employees" onPress={() => router.push({ pathname: '/admin/employees', params: { companyId, companyName } })} />
                <Divider />
                <ListRow icon="git-network-outline" title="Departments" onPress={() => router.push({ pathname: '/admin/departments', params: { companyId, companyName } })} />
                <Divider />
                <ListRow icon="receipt-outline" title="Audit log" onPress={() => router.push({ pathname: '/admin/audit', params: { companyId, companyName } })} />
              </Card>
            )}

            <View>
              <SectionTitle title="Features" />
              <Card style={{ paddingVertical: 4 }}>
                {s.data.features.map((f, i) => (
                  <View key={f.key}>
                    {i > 0 && <Divider />}
                    <View style={styles.featureRow}>
                      <View style={{ flex: 1 }}>
                        <T variant="bodyStrong">{f.name}</T>
                        <T variant="caption" tone="subtle">
                          {f.description}
                        </T>
                      </View>
                      <Switch
                        value={f.enabled}
                        disabled={!s.data.can.editFeatures || toggleFeature.isPending}
                        trackColor={{ true: t.brand.primary, false: t.colors.border }}
                        thumbColor="#FFFFFF"
                        accessibilityLabel={`${f.name} ${f.enabled ? 'on' : 'off'}`}
                        onValueChange={(on) => toggleFeature.mutate({ key: f.key, on }, { onSuccess: refreshOwnSession, onError })}
                      />
                    </View>
                  </View>
                ))}
              </Card>
              {!s.data.can.editFeatures && (
                <T variant="caption" tone="subtle" style={{ marginTop: 8 }}>
                  Features are managed by your platform administrators.
                </T>
              )}
            </View>

            {s.data.can.editBranding && (
              <View>
                <SectionTitle title="Branding" />
                <Card style={{ gap: 14 }}>
                  <View style={styles.presets}>
                    {PRESETS.map((p) => (
                      <PressableScale
                        key={p.name}
                        haptic
                        onPress={() => {
                          setPrimary(p.primary);
                          setSecondary(p.secondary);
                        }}
                        accessibilityLabel={`${p.name} preset`}
                        style={[styles.preset, primary === p.primary && { borderColor: t.colors.text }]}>
                        <View style={{ flex: 1, backgroundColor: p.primary }} />
                        <View style={{ height: 10, backgroundColor: p.secondary }} />
                      </PressableScale>
                    ))}
                  </View>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <Input label="Primary" value={primary} onChangeText={setPrimary} autoCapitalize="characters" maxLength={7} error={primary && !HEX.test(primary) ? '#RRGGBB' : undefined} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Input label="Secondary" value={secondary} onChangeText={setSecondary} autoCapitalize="characters" maxLength={7} error={secondary && !HEX.test(secondary) ? '#RRGGBB' : undefined} />
                    </View>
                  </View>
                  <Button
                    title="Apply branding"
                    icon="color-palette-outline"
                    disabled={!validColors}
                    loading={saveBranding.isPending}
                    onPress={() => saveBranding.mutate(undefined, { onSuccess: refreshOwnSession, onError })}
                  />
                </Card>
              </View>
            )}

            {s.data.can.editProfile && (
              <View>
                <SectionTitle title="Profile" />
                <Card style={{ gap: 14 }}>
                  <Input label="Tagline" value={tagline} onChangeText={setTagline} maxLength={120} />
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <Input label="Item name" value={singular} onChangeText={setSingular} maxLength={24} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Input label="Plural" value={plural} onChangeText={setPlural} maxLength={24} />
                    </View>
                  </View>
                  <Button title="Save profile" variant="secondary" loading={saveProfile.isPending} onPress={() => saveProfile.mutate(undefined, { onSuccess: refreshOwnSession, onError })} />
                </Card>
              </View>
            )}
          </View>
        )}
      </KeyboardAwareScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  preview: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 18, borderRadius: 24 },
  pill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  preset: { width: 46, height: 46, borderRadius: 14, overflow: 'hidden', borderWidth: 2, borderColor: 'transparent' },
});
