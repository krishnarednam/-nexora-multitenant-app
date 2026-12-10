import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { Avatar, Badge, Segmented } from '@/components/ui/Bits';
import { Input } from '@/components/ui/Input';
import { IconButton, PageHeader, Screen } from '@/components/ui/Screen';
import { Sheet } from '@/components/ui/Sheet';
import { SkeletonList } from '@/components/ui/Skeleton';
import { ErrorState } from '@/components/ui/States';
import { T } from '@/components/ui/Text';
import { api, ApiError } from '@/lib/api';
import { qk } from '@/lib/query';
import { useSession } from '@/state/session';
import { useTheme } from '@/theme/ThemeProvider';

type Admin = { id: string; email: string; name: string; role: 'super_admin' | 'org_admin'; status: string; lastLoginAt: string | null };

export default function PlatformAdmins() {
  const t = useTheme();
  const qc = useQueryClient();
  const meId = useSession((s) => s.session?.user.id);
  const q = useQuery({ queryKey: qk.platform('admins'), queryFn: () => api<{ data: Admin[] }>('/v1/platform/admins') });
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'org_admin' | 'super_admin'>('org_admin');
  const [error, setError] = useState<string>();

  const create = useMutation({
    mutationFn: () => api('/v1/platform/admins', { method: 'POST', body: { name, email, password, role } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['platform'] });
      setOpen(false);
      setName('');
      setEmail('');
      setPassword('');
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Something went wrong.'),
  });
  const setStatus = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) => api(`/v1/platform/admins/${id}`, { method: 'PATCH', body: { status: active ? 'active' : 'inactive' } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['platform'] }),
    onError: (e) => Alert.alert('Could not update', e instanceof ApiError ? e.message : 'Please try again.'),
  });

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <PageHeader back overline="Platform" title="Platform admins" subtitle="Super Admins and Organization Admins access every company" right={<IconButton icon="person-add" tone="primary" label="Add admin" onPress={() => setOpen(true)} />} />
        <View style={{ paddingHorizontal: 20, gap: 10 }}>
          {q.isPending ? (
            <SkeletonList count={2} />
          ) : q.isError ? (
            <ErrorState error={q.error} onRetry={() => q.refetch()} />
          ) : (
            q.data.data.map((a) => (
              <View key={a.id} style={[styles.row, { backgroundColor: t.colors.card, opacity: a.status === 'active' ? 1 : 0.6 }, t.shadow.card]}>
                <Avatar name={a.name} size={44} />
                <View style={{ flex: 1, gap: 2 }}>
                  <T variant="bodyStrong">
                    {a.name} {a.id === meId ? '(you)' : ''}
                  </T>
                  <T variant="caption" tone="muted">
                    {a.email}
                  </T>
                  <Badge label={a.role === 'super_admin' ? 'Super Admin' : 'Organization Admin'} tone={a.role === 'super_admin' ? 'primary' : 'secondary'} />
                </View>
                {a.id !== meId && (
                  <Switch value={a.status === 'active'} onValueChange={(active) => setStatus.mutate({ id: a.id, active })} trackColor={{ true: t.colors.success, false: t.colors.border }} thumbColor="#FFFFFF" accessibilityLabel={`${a.name} active`} />
                )}
              </View>
            ))
          )}
        </View>
      </ScrollView>
      <Sheet visible={open} title="New platform admin" subtitle="Can sign in through any company code." onClose={() => setOpen(false)} onSubmit={() => create.mutate()} busy={create.isPending} error={error} submitLabel="Create admin">
        <Input label="Full name" value={name} onChangeText={setName} />
        <Input label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
        <Input label="Temporary password" value={password} onChangeText={setPassword} secure hint="At least 10 characters." />
        <View style={{ gap: 8 }}>
          <T variant="label" tone="muted">
            Role
          </T>
          <Segmented options={[{ value: 'org_admin', label: 'Organization Admin' }, { value: 'super_admin', label: 'Super Admin' }]} value={role} onChange={setRole} />
        </View>
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20 },
});
