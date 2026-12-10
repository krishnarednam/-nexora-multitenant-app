import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { Card, Divider } from '@/components/ui/Bits';
import { Input } from '@/components/ui/Input';
import { PressableScale } from '@/components/ui/Pressable';
import { IconButton, PageHeader, Screen } from '@/components/ui/Screen';
import { Sheet } from '@/components/ui/Sheet';
import { SkeletonList } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/States';
import { T } from '@/components/ui/Text';
import { useAdminMutation, useAdminQuery, useAdminTarget } from '@/lib/admin';
import { api, ApiError } from '@/lib/api';
import { useCan } from '@/state/session';
import { useTheme } from '@/theme/ThemeProvider';

type Dept = { id: string; name: string; employees: number };

export default function Departments() {
  const t = useTheme();
  const can = useCan();
  const { companyName } = useAdminTarget();
  const q = useAdminQuery<{ data: Dept[] }>('departments', '/v1/admin/departments');
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState<string>();

  const create = useAdminMutation<string>('departments', (n, query) => api('/v1/admin/departments', { method: 'POST', body: { name: n }, query }));
  const remove = useAdminMutation<string>(['departments', 'users', 'employees'], (id, query) => api(`/v1/admin/departments/${id}`, { method: 'DELETE', query }));

  const confirmRemove = (d: Dept) =>
    Alert.alert(`Remove ${d.name}?`, 'Employees and users in it become unassigned.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => remove.mutate(d.id) },
    ]);

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <PageHeader back overline={companyName ?? 'Administration'} title="Departments" right={can('departments.manage') ? <IconButton icon="add" tone="primary" label="Add department" onPress={() => setOpen(true)} /> : undefined} />
        <View style={{ paddingHorizontal: 20 }}>
          {q.isPending ? (
            <SkeletonList count={3} />
          ) : q.isError ? (
            <ErrorState error={q.error} onRetry={() => q.refetch()} />
          ) : q.data.data.length === 0 ? (
            <EmptyState icon="git-network-outline" title="No departments" message="Create departments to organize employees." />
          ) : (
            <Card style={{ paddingVertical: 4 }}>
              {q.data.data.map((d, i) => (
                <View key={d.id}>
                  {i > 0 && <Divider />}
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14 }}>
                    <View style={{ width: 42, height: 42, borderRadius: 13, backgroundColor: t.colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                      <Ionicons name="git-network-outline" size={20} color={t.colors.primaryInk} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <T variant="bodyStrong">{d.name}</T>
                      <T variant="caption" tone="subtle">
                        {d.employees} employee{Number(d.employees) === 1 ? '' : 's'}
                      </T>
                    </View>
                    {can('departments.manage') && (
                      <PressableScale onPress={() => confirmRemove(d)} hitSlop={10} accessibilityLabel={`Remove ${d.name}`}>
                        <Ionicons name="trash-outline" size={19} color={t.colors.danger} />
                      </PressableScale>
                    )}
                  </View>
                </View>
              ))}
            </Card>
          )}
        </View>
      </ScrollView>
      <Sheet
        visible={open}
        title="New department"
        onClose={() => setOpen(false)}
        busy={create.isPending}
        error={error}
        submitLabel="Create"
        onSubmit={() =>
          create.mutate(name.trim(), {
            onSuccess: () => {
              setOpen(false);
              setName('');
              setError(undefined);
            },
            onError: (e) => setError(e instanceof ApiError ? e.message : 'Something went wrong.'),
          })
        }>
        <Input label="Name" value={name} onChangeText={setName} placeholder="e.g. Marketing" autoFocus />
      </Sheet>
    </Screen>
  );
}
