import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useMemo, useState } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Avatar, Badge, Chips, Segmented } from '@/components/ui/Bits';
import { PressableScale } from '@/components/ui/Pressable';
import { IconButton, PageHeader } from '@/components/ui/Screen';
import { Sheet } from '@/components/ui/Sheet';
import { SkeletonList } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/States';
import { Input } from '@/components/ui/Input';
import { T } from '@/components/ui/Text';
import { useAdminMutation, useAdminQuery, useAdminTarget } from '@/lib/admin';
import { api, ApiError } from '@/lib/api';
import { useCan, useSession } from '@/state/session';
import { useTheme } from '@/theme/ThemeProvider';

type User = {
  id: string; email: string; name: string; role: 'user_admin' | 'user'; roleName: string; title: string | null;
  status: 'active' | 'inactive'; department: { id: string; name: string } | null; lastLoginAt: string | null;
};
type Dept = { id: string; name: string };

export default function Users() {
  const t = useTheme();
  const can = useCan();
  const me = useSession((s) => s.session?.user)!;
  const { companyName } = useAdminTarget();
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<User | 'new' | null>(null);

  const users = useAdminQuery<{ data: User[]; assignableRoles: string[] }>('users', '/v1/admin/users');
  const depts = useAdminQuery<{ data: Dept[] }>('departments', '/v1/admin/departments');
  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (users.data?.data ?? []).filter((u) => !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q));
  }, [users.data, search]);

  const canManage = (u: User) => can('users.manage') && (me.kind === 'platform_admin' || u.role === 'user');

  return (
    <View style={{ flex: 1, backgroundColor: t.colors.bg }}>
      <StatusBar style="dark" />
      <ScrollView refreshControl={<RefreshControl refreshing={users.isRefetching} onRefresh={() => void users.refetch()} tintColor={t.brand.primary} />} contentContainerStyle={{ paddingBottom: 40 }}>
        <PageHeader
          back
          overline={companyName ?? 'Administration'}
          title="Users"
          subtitle={users.data ? `${users.data.data.length} accounts` : undefined}
          right={can('users.manage') ? <IconButton icon="person-add" tone="primary" label="Add user" onPress={() => setEditing('new')} /> : undefined}
        />
        <View style={[styles.search, { backgroundColor: t.colors.card, borderColor: t.colors.border }]}>
          <Ionicons name="search" size={18} color={t.colors.textSubtle} />
          <TextInput value={search} onChangeText={setSearch} placeholder="Search name or email" placeholderTextColor={t.colors.textSubtle} style={{ flex: 1, height: 48, color: t.colors.text, fontFamily: t.fonts.medium }} />
        </View>

        <View style={{ paddingHorizontal: 20, marginTop: 16 }}>
          {users.isPending ? (
            <SkeletonList count={4} />
          ) : users.isError ? (
            <ErrorState error={users.error} onRetry={() => users.refetch()} />
          ) : list.length === 0 ? (
            <EmptyState icon="people-outline" title={search ? 'No matches' : 'No users yet'} message={search ? 'Try another name or email.' : 'Add the first user for this company.'} />
          ) : (
            <View style={{ gap: 10 }}>
              {list.map((u) => (
                <PressableScale key={u.id} disabled={!canManage(u)} onPress={() => setEditing(u)} style={[styles.row, { backgroundColor: t.colors.card, opacity: u.status === 'active' ? 1 : 0.6 }, t.shadow.card]}>
                  <Avatar name={u.name} size={44} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <T variant="bodyStrong" numberOfLines={1}>
                      {u.name} {u.id === me.id ? '(you)' : ''}
                    </T>
                    <T variant="caption" tone="muted" numberOfLines={1}>
                      {u.email}
                    </T>
                    <View style={{ flexDirection: 'row', gap: 6, marginTop: 4, flexWrap: 'wrap' }}>
                      <Badge label={u.roleName} tone={u.role === 'user_admin' ? 'primary' : 'neutral'} />
                      {u.department && <Badge label={u.department.name} tone="secondary" />}
                      {u.status !== 'active' && <Badge label="Deactivated" tone="danger" />}
                    </View>
                  </View>
                  {canManage(u) && <Ionicons name="create-outline" size={20} color={t.colors.textSubtle} />}
                </PressableScale>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      {editing && (
        <UserSheet
          user={editing === 'new' ? null : editing}
          roles={users.data?.assignableRoles ?? ['user']}
          departments={depts.data?.data ?? []}
          isSelf={editing !== 'new' && editing.id === me.id}
          onClose={() => setEditing(null)}
        />
      )}
    </View>
  );
}

function UserSheet({ user, roles, departments, isSelf, onClose }: { user: User | null; roles: string[]; departments: Dept[]; isSelf: boolean; onClose: () => void }) {
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [title, setTitle] = useState(user?.title ?? '');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<string>(user?.role ?? 'user');
  const [status, setStatus] = useState<string>(user?.status ?? 'active');
  const [dept, setDept] = useState(user?.department?.id ?? '');
  const [error, setError] = useState<string>();
  const [fields, setFields] = useState<Record<string, string>>({});

  const save = useAdminMutation<void>(['users', 'departments'], async (_v, query) => {
    if (user) {
      const body: Record<string, unknown> = { name, title: title || null, departmentId: dept || null };
      if (!isSelf) Object.assign(body, { role, status });
      if (password) body.password = password;
      return api(`/v1/admin/users/${user.id}`, { method: 'PATCH', body, query });
    }
    return api('/v1/admin/users', { method: 'POST', body: { name, email, password, role, title: title || null, departmentId: dept || null }, query });
  });

  const submit = () => {
    setError(undefined);
    save.mutate(undefined, {
      onSuccess: onClose,
      onError: (e) => {
        setError(e instanceof ApiError ? e.message : 'Something went wrong.');
        setFields(e instanceof ApiError ? (e.fields ?? {}) : {});
      },
    });
  };

  return (
    <Sheet visible title={user ? 'Edit user' : 'New user'} subtitle={user ? user.email : 'They will sign in with this company code.'} onClose={onClose} onSubmit={submit} busy={save.isPending} error={error} submitLabel={user ? 'Save changes' : 'Create user'}>
      <Input label="Full name" value={name} onChangeText={setName} error={fields.name} />
      {!user && <Input label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" error={fields.email} />}
      <Input label={user ? 'Reset password (optional)' : 'Temporary password'} value={password} onChangeText={setPassword} secure error={fields.password} hint="At least 8 characters." />
      <Input label="Job title" value={title} onChangeText={setTitle} />
      {departments.length > 0 && (
        <View style={{ gap: 8 }}>
          <T variant="label" tone="muted">
            Department
          </T>
          <Chips style={{ paddingHorizontal: 0 }} options={[{ value: '', label: 'None' }, ...departments.map((d) => ({ value: d.id, label: d.name }))]} value={dept} onChange={setDept} />
        </View>
      )}
      {!isSelf && roles.length > 1 && (
        <View style={{ gap: 8 }}>
          <T variant="label" tone="muted">
            Role
          </T>
          <Segmented options={roles.map((r) => ({ value: r, label: r === 'user_admin' ? 'User Admin' : 'User' }))} value={role} onChange={setRole} />
        </View>
      )}
      {user && !isSelf && (
        <View style={{ gap: 8 }}>
          <T variant="label" tone="muted">
            Access
          </T>
          <Segmented
            options={[{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Deactivated' }]}
            value={status}
            onChange={(v) => {
              if (v === 'inactive') Alert.alert('Deactivate user?', 'They will be signed out on every device.');
              setStatus(v);
            }}
          />
        </View>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 20, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20 },
});
