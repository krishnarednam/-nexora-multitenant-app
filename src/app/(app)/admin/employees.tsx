import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Avatar, Badge, Chips } from '@/components/ui/Bits';
import { Input } from '@/components/ui/Input';
import { IconButton, PageHeader, Screen } from '@/components/ui/Screen';
import { Sheet } from '@/components/ui/Sheet';
import { SkeletonList } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/States';
import { T } from '@/components/ui/Text';
import { useAdminMutation, useAdminQuery, useAdminTarget } from '@/lib/admin';
import { api, ApiError } from '@/lib/api';
import { shortDate } from '@/lib/format';
import { useCan } from '@/state/session';
import { useTheme } from '@/theme/ThemeProvider';

type Employee = {
  id: string; code: string; name: string; email: string | null; designation: string | null; joinedOn: string | null;
  status: string; hasAccount: boolean; department: { id: string; name: string } | null;
};

export default function Employees() {
  const t = useTheme();
  const can = useCan();
  const { companyName } = useAdminTarget();
  const q = useAdminQuery<{ data: Employee[] }>('employees', '/v1/admin/employees');
  const depts = useAdminQuery<{ data: { id: string; name: string }[] }>('departments', '/v1/admin/departments');
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const list = useMemo(() => {
    const s = search.trim().toLowerCase();
    return (q.data?.data ?? []).filter((e) => !s || [e.name, e.code, e.designation ?? ''].some((v) => v.toLowerCase().includes(s)));
  }, [q.data, search]);

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <PageHeader back overline={companyName ?? 'Administration'} title="Employees" subtitle={q.data ? `${q.data.data.length} records` : undefined} right={can('employees.manage') ? <IconButton icon="add" tone="primary" label="Add employee" onPress={() => setOpen(true)} /> : undefined} />
        <View style={[styles.search, { backgroundColor: t.colors.card, borderColor: t.colors.border }]}>
          <Ionicons name="search" size={18} color={t.colors.textSubtle} />
          <TextInput value={search} onChangeText={setSearch} placeholder="Search name, code or designation" placeholderTextColor={t.colors.textSubtle} style={{ flex: 1, minWidth: 0, height: 48, color: t.colors.text, fontFamily: t.fonts.medium }} />
        </View>
        <View style={{ paddingHorizontal: 20, marginTop: 16, gap: 10 }}>
          {q.isPending ? (
            <SkeletonList count={4} />
          ) : q.isError ? (
            <ErrorState error={q.error} onRetry={() => q.refetch()} />
          ) : list.length === 0 ? (
            <EmptyState icon="id-card-outline" title={search ? 'No matches' : 'No employees yet'} />
          ) : (
            list.map((e) => (
              <View key={e.id} style={[styles.row, { backgroundColor: t.colors.card }, t.shadow.card]}>
                <Avatar name={e.name} size={44} />
                <View style={{ flex: 1, gap: 2 }}>
                  <T variant="bodyStrong">{e.name}</T>
                  <T variant="caption" tone="muted">
                    {e.designation ?? '—'}
                    {e.joinedOn ? ` · joined ${shortDate(e.joinedOn)}` : ''}
                  </T>
                  <View style={{ flexDirection: 'row', gap: 6, marginTop: 4, flexWrap: 'wrap' }}>
                    <Badge label={e.code} />
                    {e.department && <Badge label={e.department.name} tone="secondary" />}
                    {e.hasAccount && <Badge label="App user" tone="primary" icon="phone-portrait-outline" />}
                  </View>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>
      {open && <EmployeeSheet departments={depts.data?.data ?? []} onClose={() => setOpen(false)} />}
    </Screen>
  );
}

function EmployeeSheet({ departments, onClose }: { departments: { id: string; name: string }[]; onClose: () => void }) {
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [designation, setDesignation] = useState('');
  const [email, setEmail] = useState('');
  const [joined, setJoined] = useState(new Date().toISOString().slice(0, 10));
  const [dept, setDept] = useState('');
  const [error, setError] = useState<string>();
  const [fields, setFields] = useState<Record<string, string>>({});
  const save = useAdminMutation<void>(['employees', 'departments'], (_v, query) =>
    api('/v1/admin/employees', {
      method: 'POST',
      query,
      body: { code, name, designation: designation || null, email: email || null, joinedOn: joined || null, departmentId: dept || null },
    }),
  );
  return (
    <Sheet
      visible
      title="New employee"
      onClose={onClose}
      busy={save.isPending}
      error={error}
      submitLabel="Add employee"
      onSubmit={() =>
        save.mutate(undefined, {
          onSuccess: onClose,
          onError: (e) => {
            setError(e instanceof ApiError ? e.message : 'Something went wrong.');
            setFields(e instanceof ApiError ? (e.fields ?? {}) : {});
          },
        })
      }>
      <Input label="Employee code" value={code} onChangeText={setCode} autoCapitalize="characters" error={fields.code} placeholder="e.g. EMP-104" />
      <Input label="Full name" value={name} onChangeText={setName} error={fields.name} />
      <Input label="Designation" value={designation} onChangeText={setDesignation} />
      <Input label="Email (optional)" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" error={fields.email} />
      <Input label="Joined on" value={joined} onChangeText={setJoined} placeholder="YYYY-MM-DD" error={fields.joinedOn} />
      {departments.length > 0 && (
        <View style={{ gap: 8 }}>
          <T variant="label" tone="muted">
            Department
          </T>
          <Chips style={{ paddingHorizontal: 0 }} options={[{ value: '', label: 'None' }, ...departments.map((d) => ({ value: d.id, label: d.name }))]} value={dept} onChange={setDept} />
        </View>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 20, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20 },
});
