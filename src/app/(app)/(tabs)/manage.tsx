import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { CompanyLogo } from '@/components/brand/Logos';
import { Badge, Card, Divider, ListRow, SectionTitle } from '@/components/ui/Bits';
import { PressableScale } from '@/components/ui/Pressable';
import { PageHeader } from '@/components/ui/Screen';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorState } from '@/components/ui/States';
import { T } from '@/components/ui/Text';
import { api } from '@/lib/api';
import { TAB_BAR_SPACE } from '@/lib/format';
import { qk } from '@/lib/query';
import type { Company } from '@/lib/types';
import { useCan, useSession } from '@/state/session';
import { useTheme } from '@/theme/ThemeProvider';

type Overview = {
  companies: { id: string; name: string; code: string; status: string; primary_color: string; users: number; items: number; items_this_week: number }[];
  platformAdmins: number;
};

export default function Manage() {
  const t = useTheme();
  const can = useCan();
  const session = useSession((s) => s.session)!;
  const platform = can('companies.read_all');
  const overview = useQuery({ queryKey: qk.platform('overview'), queryFn: () => api<Overview>('/v1/platform/overview'), enabled: platform });
  const companies = useQuery({ queryKey: qk.platform('companies'), queryFn: () => api<{ data: (Company & { status: string })[] }>('/v1/platform/companies'), enabled: platform });

  const openCompany = (id: string, name: string) => router.push({ pathname: '/admin/company', params: { companyId: id, companyName: name } });

  return (
    <View style={{ flex: 1, backgroundColor: t.colors.bg }}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE + 10 }}>
        <PageHeader overline={session.user.roleName} title="Manage" subtitle={platform ? 'Every company on the platform' : `Administration for ${session.company.name}`} />

        <View style={{ paddingHorizontal: 20, gap: 24 }}>
          {platform && (
            <Animated.View entering={FadeInDown.duration(350)}>
              <SectionTitle title="All companies" action={can('companies.create') ? 'New company' : undefined} onAction={() => router.push('/admin/companies')} />
              {overview.isPending ? (
                <View style={{ gap: 10 }}>
                  {[0, 1, 2].map((i) => (
                    <Skeleton key={i} h={86} r={20} />
                  ))}
                </View>
              ) : overview.isError ? (
                <ErrorState compact error={overview.error} onRetry={() => overview.refetch()} />
              ) : (
                <View style={{ gap: 10 }}>
                  {overview.data.companies.map((c) => {
                    const full = companies.data?.data.find((x) => x.id === c.id);
                    return (
                      <PressableScale key={c.id} onPress={() => openCompany(c.id, c.name)} style={[styles.company, { backgroundColor: t.colors.card }, t.shadow.card]} accessibilityRole="button">
                        {full ? <CompanyLogo company={full} size={46} /> : <View style={{ width: 46, height: 46, borderRadius: 12, backgroundColor: c.primary_color }} />}
                        <View style={{ flex: 1 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <T variant="bodyStrong" numberOfLines={1} style={{ flexShrink: 1 }}>
                              {c.name}
                            </T>
                            {c.id === session.company.id && <Badge label="Current" tone="primary" />}
                            {c.status !== 'active' && <Badge label="Inactive" tone="danger" />}
                          </View>
                          <T variant="caption" tone="muted">
                            {c.users} users · {c.items} items · +{c.items_this_week} this week
                          </T>
                        </View>
                        <Badge label={c.code} tone="secondary" />
                      </PressableScale>
                    );
                  })}
                </View>
              )}
            </Animated.View>
          )}

          <Animated.View entering={FadeInDown.delay(60).duration(350)}>
            <SectionTitle title={platform ? `${session.company.name} (current)` : 'Your company'} />
            <Card style={{ paddingVertical: 4 }}>
              {can('users.read') && <ListRow icon="people-outline" title="Users" subtitle="Accounts, roles and access" onPress={() => router.push('/admin/users')} />}
              {can('employees.read') && (
                <>
                  <Divider />
                  <ListRow icon="id-card-outline" title="Employees" subtitle="Employee records and designations" onPress={() => router.push('/admin/employees')} />
                  <Divider />
                  <ListRow icon="git-network-outline" title="Departments" subtitle="Organization structure" onPress={() => router.push('/admin/departments')} />
                </>
              )}
              <Divider />
              <ListRow icon="color-palette-outline" title="Company settings" subtitle="Profile, branding and features" onPress={() => router.push('/admin/company')} />
              {can('audit.read') && (
                <>
                  <Divider />
                  <ListRow icon="receipt-outline" title="Audit log" subtitle="Sign-ins and changes" onPress={() => router.push('/admin/audit')} />
                </>
              )}
            </Card>
          </Animated.View>

          {can('platform_admins.manage') && (
            <Animated.View entering={FadeInDown.delay(120).duration(350)}>
              <SectionTitle title="Platform" />
              <Card style={{ paddingVertical: 4 }}>
                <ListRow
                  icon="shield-half-outline"
                  title="Platform admins"
                  subtitle={`${overview.data?.platformAdmins ?? '…'} active Super & Organization Admins`}
                  onPress={() => router.push('/admin/admins')}
                />
                <Divider />
                <ListRow icon="add-circle-outline" title="Create company" subtitle="New tenant with branding and features — no app update" onPress={() => router.push('/admin/companies')} />
              </Card>
            </Animated.View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  company: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20 },
});
