import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { CompanyLogo } from '@/components/brand/Logos';
import { Badge, Card } from '@/components/ui/Bits';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { PressableScale } from '@/components/ui/Pressable';
import { PageHeader, Screen } from '@/components/ui/Screen';
import { SkeletonList } from '@/components/ui/Skeleton';
import { ErrorState } from '@/components/ui/States';
import { T } from '@/components/ui/Text';
import { api, ApiError } from '@/lib/api';
import { qk } from '@/lib/query';
import type { Company } from '@/lib/types';
import { useCan, useSession } from '@/state/session';
import { useTheme } from '@/theme/ThemeProvider';

const FEATURES = [
  { key: 'wishlist', name: 'Wishlist' },
  { key: 'item_pricing', name: 'Pricing & stock' },
  { key: 'task_assignment', name: 'Task assignment' },
  { key: 'reports', name: 'Reports' },
];
const HEX = /^#[0-9A-Fa-f]{6}$/;

export default function Companies() {
  const t = useTheme();
  const can = useCan();
  const qc = useQueryClient();
  const currentId = useSession((s) => s.session?.company.id);
  const list = useQuery({ queryKey: qk.platform('companies'), queryFn: () => api<{ data: (Company & { status: string })[] }>('/v1/platform/companies') });

  const setStatus = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      api(`/v1/platform/companies/${id}/status`, { method: 'PATCH', body: { status: active ? 'active' : 'inactive' } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['platform'] }),
    onError: (e) => Alert.alert('Could not update', e instanceof ApiError ? e.message : 'Please try again.'),
  });

  // create form
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [industry, setIndustry] = useState('');
  const [singular, setSingular] = useState('Item');
  const [plural, setPlural] = useState('Items');
  const [primary, setPrimary] = useState('#14213D');
  const [secondary, setSecondary] = useState('#FCA311');
  const [features, setFeatures] = useState<Record<string, boolean>>({ wishlist: true });
  const [adminEmail, setAdminEmail] = useState('');
  const [adminName, setAdminName] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});

  const create = useMutation({
    mutationFn: () =>
      api('/v1/platform/companies', {
        method: 'POST',
        body: {
          code, name, industry, itemSingular: singular, itemPlural: plural, primary, secondary, features,
          ...(adminEmail ? { admin: { email: adminEmail, name: adminName || 'Company Admin', password: adminPassword } } : {}),
        },
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['platform'] });
      qc.invalidateQueries({ queryKey: ['public'] });
      Alert.alert('Company created', `${name} is live. Users can now pick it or enter code ${code.toUpperCase()}.`);
      setCode('');
      setName('');
      setIndustry('');
      setAdminEmail('');
      setAdminName('');
      setAdminPassword('');
      setFields({});
    },
    onError: (e) => {
      setFields(e instanceof ApiError ? (e.fields ?? {}) : {});
      Alert.alert('Could not create', e instanceof ApiError ? e.message : 'Please try again.');
    },
  });

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <PageHeader back overline="Platform" title="Companies" subtitle="Tenants, their status and new sign-ups" />
        <View style={{ paddingHorizontal: 20, gap: 12 }}>
          {list.isPending ? (
            <SkeletonList count={3} />
          ) : list.isError ? (
            <ErrorState error={list.error} onRetry={() => list.refetch()} />
          ) : (
            list.data.data.map((c) => (
              <PressableScale key={c.id} onPress={() => router.push({ pathname: '/admin/company', params: { companyId: c.id, companyName: c.name } })} style={[styles.row, { backgroundColor: t.colors.card }, t.shadow.card]}>
                <CompanyLogo company={c} size={44} />
                <View style={{ flex: 1 }}>
                  <T variant="bodyStrong">{c.name}</T>
                  <View style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
                    <Badge label={c.code} tone="secondary" />
                    <Badge label={c.status === 'active' ? 'Active' : 'Inactive'} tone={c.status === 'active' ? 'success' : 'danger'} />
                  </View>
                </View>
                {can('companies.status') && c.id !== currentId && (
                  <Switch
                    value={c.status === 'active'}
                    onValueChange={(active) =>
                      active
                        ? setStatus.mutate({ id: c.id, active })
                        : Alert.alert(`Deactivate ${c.name}?`, 'All of its users are signed out and it disappears from the company list.', [
                            { text: 'Cancel', style: 'cancel' },
                            { text: 'Deactivate', style: 'destructive', onPress: () => setStatus.mutate({ id: c.id, active }) },
                          ])
                    }
                    trackColor={{ true: t.colors.success, false: t.colors.border }}
                    thumbColor="#FFFFFF"
                    accessibilityLabel={`${c.name} active`}
                  />
                )}
              </PressableScale>
            ))
          )}

          {can('companies.create') && (
            <Card style={{ gap: 14, marginTop: 12 }}>
              <T variant="heading">Create a company</T>
              <T variant="caption" tone="muted">
                Branding and features are stored on the server — the app picks them up instantly, no new build.
              </T>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Input label="Code" value={code} onChangeText={setCode} autoCapitalize="characters" maxLength={12} error={fields.code} placeholder="ORBIT" />
                </View>
                <View style={{ flex: 2 }}>
                  <Input label="Name" value={name} onChangeText={setName} error={fields.name} placeholder="Orbit Health" />
                </View>
              </View>
              <Input label="Industry" value={industry} onChangeText={setIndustry} error={fields.industry} placeholder="Healthcare & Clinics" />
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Input label="Item name" value={singular} onChangeText={setSingular} />
                </View>
                <View style={{ flex: 1 }}>
                  <Input label="Plural" value={plural} onChangeText={setPlural} />
                </View>
              </View>
              <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
                <View style={{ flex: 1 }}>
                  <Input label="Primary" value={primary} onChangeText={setPrimary} autoCapitalize="characters" maxLength={7} error={HEX.test(primary) ? undefined : '#RRGGBB'} />
                </View>
                <View style={{ flex: 1 }}>
                  <Input label="Secondary" value={secondary} onChangeText={setSecondary} autoCapitalize="characters" maxLength={7} error={HEX.test(secondary) ? undefined : '#RRGGBB'} />
                </View>
                <View style={[styles.swatch, { backgroundColor: HEX.test(primary) ? primary : '#ccc' }]}>
                  <View style={{ height: 12, backgroundColor: HEX.test(secondary) ? secondary : '#eee' }} />
                </View>
              </View>
              <View style={{ gap: 4 }}>
                <T variant="label" tone="muted">
                  Features
                </T>
                {FEATURES.map((f) => (
                  <View key={f.key} style={styles.feature}>
                    <T variant="body">{f.name}</T>
                    <Switch value={Boolean(features[f.key])} onValueChange={(v) => setFeatures((s) => ({ ...s, [f.key]: v }))} trackColor={{ true: t.brand.primary, false: t.colors.border }} thumbColor="#FFFFFF" />
                  </View>
                ))}
              </View>
              <T variant="label" tone="muted">
                First User Admin (optional)
              </T>
              <Input label="Admin email" value={adminEmail} onChangeText={setAdminEmail} autoCapitalize="none" keyboardType="email-address" error={fields['admin.email']} />
              {adminEmail.length > 0 && (
                <>
                  <Input label="Admin name" value={adminName} onChangeText={setAdminName} />
                  <Input label="Temporary password" value={adminPassword} onChangeText={setAdminPassword} secure error={fields['admin.password']} hint="At least 8 characters." />
                </>
              )}
              <Button title="Create company" icon="business-outline" loading={create.isPending} disabled={!code || !name || !industry || !HEX.test(primary) || !HEX.test(secondary)} onPress={() => create.mutate()} />
            </Card>
          )}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20 },
  swatch: { width: 50, height: 54, borderRadius: 14, overflow: 'hidden', justifyContent: 'flex-end' },
  feature: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 },
});
