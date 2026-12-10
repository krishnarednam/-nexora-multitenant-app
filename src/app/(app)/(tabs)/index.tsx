import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CompanyLogo } from '@/components/brand/Logos';
import { Badge, Card, SectionTitle } from '@/components/ui/Bits';
import { PressableScale } from '@/components/ui/Pressable';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/States';
import { T } from '@/components/ui/Text';
import { categoryIcon, greeting, money, STATUS_LABEL, TAB_BAR_SPACE } from '@/lib/format';
import { useDashboard } from '@/lib/hooks';
import { useCan, useFeature, useSession } from '@/state/session';
import { useTheme } from '@/theme/ThemeProvider';
import { Screen } from '@/components/ui/Screen';

type Stat = { label: string; value: number | string; icon: keyof typeof Ionicons.glyphMap; onPress?: () => void };

export default function Home() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const session = useSession((s) => s.session)!;
  const can = useCan();
  const tasks = useFeature('task_assignment');
  const pricing = useFeature('item_pricing');
  const wishlist = useFeature('wishlist') && can('wishlist.use');
  const reports = useFeature('reports') && can('reports.read');
  const dash = useDashboard();
  const { company, user } = session;
  const label = company.itemLabel;
  const s = dash.data?.stats;

  const stats: Stat[] = s
    ? [
        { label: `Total ${label.plural.toLowerCase()}`, value: s.total, icon: 'layers-outline' as const, onPress: () => router.navigate('/items') },
        ...(tasks
          ? [
              { label: 'Assigned to me', value: s.assigned_to_me, icon: 'person-outline' as const, onPress: () => router.navigate({ pathname: '/items', params: { scope: 'assigned' } }) },
              { label: 'Open tasks', value: s.open, icon: 'time-outline' as const },
              { label: 'Completed', value: s.done, icon: 'checkmark-done-outline' as const },
            ]
          : [
              { label: 'New this week', value: s.new_this_week, icon: 'sparkles-outline' as const },
              ...(wishlist ? [{ label: 'In my wishlist', value: s.wishlist, icon: 'heart-outline' as const, onPress: () => router.navigate('/wishlist') }] : []),
              ...(pricing ? [{ label: 'Out of stock', value: s.out_of_stock, icon: 'alert-circle-outline' as const }] : []),
              ...(!wishlist && !pricing ? [{ label: 'Created by me', value: s.mine, icon: 'create-outline' as const }] : []),
            ]),
      ].slice(0, 4)
    : [];

  return (
    <Screen>
      <StatusBar style="light" />
      <ScrollView
        contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE }}
        refreshControl={<RefreshControl refreshing={dash.isRefetching} onRefresh={() => void dash.refetch()} tintColor="#FFFFFF" progressViewOffset={insets.top} />}>
        <LinearGradient colors={[t.colors.heroFrom, t.brand.primary, t.colors.heroTo]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.hero, { paddingTop: insets.top + 14 }]}>
          <View style={[styles.orb, { backgroundColor: t.brand.secondary }]} />
          <View style={styles.heroTop}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
              <CompanyLogo company={company} size={40} />
              <View style={{ flex: 1 }}>
                <T variant="label" color={t.colors.onPrimary} numberOfLines={1}>
                  {company.name}
                </T>
                <T variant="caption" color={t.colors.onPrimary} style={{ opacity: 0.7 }} numberOfLines={1}>
                  {company.industry}
                </T>
              </View>
            </View>
            <View style={[styles.rolePill, { backgroundColor: t.brand.secondary }]}>
              <T variant="label" color={t.colors.onSecondary} style={{ fontSize: 12 }}>
                {user.roleName}
              </T>
            </View>
          </View>
          <T variant="body" color={t.colors.onPrimary} style={{ opacity: 0.75, marginTop: 26 }}>
            {greeting()},
          </T>
          <T variant="display" color={t.colors.onPrimary}>
            {user.name.split(' ')[0]}
          </T>
          <T variant="body" color={t.colors.onPrimary} style={{ opacity: 0.75, marginTop: 4 }}>
            {company.tagline ?? `Here's what's happening at ${company.name}.`}
          </T>
        </LinearGradient>

        {/* Stats float over the hero */}
        <View style={styles.statsGrid}>
          {dash.isPending
            ? [0, 1, 2, 3].map((i) => (
                <View key={i} style={styles.statCell}>
                  <View style={[styles.stat, { backgroundColor: t.colors.card }, t.shadow.card]}>
                    <Skeleton w={36} h={36} r={12} />
                    <Skeleton w="50%" h={22} style={{ marginTop: 14 }} />
                    <Skeleton w="70%" h={11} style={{ marginTop: 8 }} />
                  </View>
                </View>
              ))
            : stats.map((st, i) => (
                <Animated.View key={st.label} entering={FadeInDown.delay(i * 60).duration(400)} style={styles.statCell}>
                  <PressableScale onPress={st.onPress} disabled={!st.onPress} style={[styles.stat, { backgroundColor: t.colors.card }, t.shadow.card]}>
                    <View style={[styles.statIcon, { backgroundColor: t.colors.primarySoft }]}>
                      <Ionicons name={st.icon} size={19} color={t.colors.primaryInk} />
                    </View>
                    <T variant="title" style={{ marginTop: 12 }}>
                      {st.value}
                    </T>
                    <T variant="caption" tone="muted" numberOfLines={1}>
                      {st.label}
                    </T>
                  </PressableScale>
                </Animated.View>
              ))}
        </View>

        {dash.isError && <ErrorState error={dash.error} onRetry={() => dash.refetch()} compact />}

        <View style={{ paddingHorizontal: 20, gap: 26, marginTop: 8 }}>
          <View>
            <SectionTitle title="Quick actions" />
            <View style={{ flexDirection: 'row', gap: 12 }}>
              {can('items.create') && (
                <QuickAction icon="add-circle" label={`New ${label.singular.toLowerCase()}`} onPress={() => router.push('/items/new')} primary />
              )}
              <QuickAction icon="search" label={`Browse ${label.plural.toLowerCase()}`} onPress={() => router.navigate('/items')} />
              {reports && <QuickAction icon="stats-chart" label="Insights" onPress={() => router.navigate('/reports')} />}
              {wishlist && <QuickAction icon="heart" label="Wishlist" onPress={() => router.navigate('/wishlist')} />}
            </View>
          </View>

          {dash.data?.team && (
            <Card style={{ flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 18 }} onPress={() => router.navigate('/manage')}>
              <TeamStat label="Users" value={dash.data.team.users} />
              <View style={{ width: 1, backgroundColor: t.colors.border }} />
              <TeamStat label="Employees" value={dash.data.team.employees} />
              <View style={{ width: 1, backgroundColor: t.colors.border }} />
              <TeamStat label="Departments" value={dash.data.team.departments} />
            </Card>
          )}

          <View>
            <SectionTitle title={`Recent ${label.plural.toLowerCase()}`} action="See all" onAction={() => router.navigate('/items')} />
            {dash.isPending ? (
              <View style={{ gap: 10 }}>
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} h={64} r={18} />
                ))}
              </View>
            ) : dash.data?.recent.length === 0 ? (
              <EmptyState
                compact
                icon="file-tray-outline"
                title={`No ${label.plural.toLowerCase()} yet`}
                message={`Create the first ${label.singular.toLowerCase()} for ${company.name}.`}
                action={can('items.create') ? { title: `Add ${label.singular.toLowerCase()}`, onPress: () => router.push('/items/new'), icon: 'add' } : undefined}
              />
            ) : (
              <Card style={{ paddingVertical: 6 }}>
                {dash.data?.recent.map((r, i) => (
                  <PressableScale
                    key={r.id}
                    scaleTo={0.985}
                    onPress={() => router.push({ pathname: '/items/[id]', params: { id: r.id } })}
                    style={[styles.recentRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.colors.border }]}>
                    <View style={[styles.recentIcon, { backgroundColor: t.colors.primarySoft }]}>
                      <Ionicons name={categoryIcon(r.category) as never} size={18} color={t.colors.primaryInk} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <T variant="bodyStrong" numberOfLines={1}>
                        {r.title}
                      </T>
                      <T variant="caption" tone="subtle" numberOfLines={1}>
                        {r.category ?? 'General'}
                        {r.assigneeName ? ` · ${r.assigneeName}` : ''}
                      </T>
                    </View>
                    {pricing && r.price !== null ? (
                      <T variant="label" tone="primary">
                        {money(r.price)}
                      </T>
                    ) : (
                      <Badge label={STATUS_LABEL[r.status] ?? r.status} tone="primary" />
                    )}
                  </PressableScale>
                ))}
              </Card>
            )}
          </View>
        </View>
      </ScrollView>
    </Screen>
  );
}

function QuickAction({ icon, label, onPress, primary }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; primary?: boolean }) {
  const t = useTheme();
  return (
    <PressableScale haptic onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={[styles.quick, { backgroundColor: primary ? t.brand.primary : t.colors.card }, t.shadow.card]}>
      <Ionicons name={icon} size={24} color={primary ? t.colors.onPrimary : t.colors.primaryInk} />
      <T variant="label" color={primary ? t.colors.onPrimary : t.colors.text} align="center" numberOfLines={2} style={{ fontSize: 12 }}>
        {label}
      </T>
    </PressableScale>
  );
}

function TeamStat({ label, value }: { label: string; value: number }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <T variant="heading">{value}</T>
      <T variant="caption" tone="muted">
        {label}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { paddingHorizontal: 22, paddingBottom: 86, borderBottomLeftRadius: 34, borderBottomRightRadius: 34, overflow: 'hidden' },
  orb: { position: 'absolute', width: 280, height: 280, borderRadius: 140, top: -110, right: -90, opacity: 0.2 },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  rolePill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 14, marginTop: -60, marginBottom: 14 },
  statCell: { width: '50%', padding: 6 },
  stat: { borderRadius: 22, padding: 16, flex: 1, minHeight: 124 },
  statIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  quick: { flex: 1, minHeight: 92, borderRadius: 20, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 10 },
  recentRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  recentIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
});
