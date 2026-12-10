import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Card, SectionTitle } from '@/components/ui/Bits';
import { PageHeader } from '@/components/ui/Screen';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/States';
import { T } from '@/components/ui/Text';
import { compact, shortDate, STATUS_LABEL, TAB_BAR_SPACE } from '@/lib/format';
import { useReports } from '@/lib/hooks';
import { useSession } from '@/state/session';
import { useTheme } from '@/theme/ThemeProvider';

export default function Reports() {
  const t = useTheme();
  const label = useSession((s) => s.session?.company.itemLabel)!;
  const companyName = useSession((s) => s.session?.company.name);
  const r = useReports();
  const d = r.data;
  const hasEnrolment = (d?.totals.enrolled ?? 0) > 0;

  return (
    <View style={{ flex: 1, backgroundColor: t.colors.bg }}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE + 10 }}
        refreshControl={<RefreshControl refreshing={r.isRefetching} onRefresh={() => void r.refetch()} tintColor={t.brand.primary} />}>
        <PageHeader overline={companyName} title="Reports" subtitle="Live insights from your company's data" />

        {r.isPending ? (
          <View style={{ paddingHorizontal: 20, gap: 14 }}>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Skeleton h={108} r={22} style={{ flex: 1 }} />
              <Skeleton h={108} r={22} style={{ flex: 1 }} />
            </View>
            <Skeleton h={200} r={22} />
            <Skeleton h={220} r={22} />
          </View>
        ) : r.isError ? (
          <ErrorState error={r.error} onRetry={() => r.refetch()} />
        ) : !d || d.totals.items === 0 ? (
          <EmptyState icon="stats-chart-outline" title="No data yet" message={`Reports appear once ${label.plural.toLowerCase()} are added.`} />
        ) : (
          <View style={{ paddingHorizontal: 20, gap: 22 }}>
            {/* Headline numbers: stat tiles, not charts */}
            <View style={styles.tiles}>
              <Tile icon="layers-outline" value={compact(d.totals.items)} label={`Total ${label.plural.toLowerCase()}`} />
              {hasEnrolment ? (
                <Tile icon="people-outline" value={compact(d.totals.enrolled)} label="Learners enrolled" />
              ) : (
                <Tile icon="pricetags-outline" value={String(d.byCategory.length)} label="Categories" />
              )}
              {hasEnrolment && d.totals.avg_rating !== null && <Tile icon="star-outline" value={Number(d.totals.avg_rating).toFixed(1)} label="Average rating" />}
              {hasEnrolment && <Tile icon="time-outline" value={compact(Number(d.totals.hours))} label="Hours of content" />}
            </View>

            <Animated.View entering={FadeInDown.duration(400)}>
              <SectionTitle title={hasEnrolment ? 'Enrolment by category' : `${label.plural} by category`} />
              <Card style={{ gap: 14 }}>
                <BarList rows={d.byCategory.map((c) => ({ key: c.name, label: c.name, value: hasEnrolment ? Number(c.enrolled) : Number(c.n) }))} />
              </Card>
            </Animated.View>

            <Animated.View entering={FadeInDown.delay(80).duration(400)}>
              <SectionTitle title="Created in the last 14 days" />
              <Card>
                <TrendBars data={d.trend.map((p) => ({ day: p.day, n: Number(p.n) }))} unit={label.plural.toLowerCase()} />
              </Card>
            </Animated.View>

            <Animated.View entering={FadeInDown.delay(140).duration(400)}>
              <SectionTitle title="By status" />
              <Card style={{ gap: 14 }}>
                <BarList rows={d.byStatus.map((s) => ({ key: s.status, label: STATUS_LABEL[s.status] ?? s.status, value: Number(s.n) }))} />
              </Card>
            </Animated.View>

            {d.top.length > 0 && (
              <Animated.View entering={FadeInDown.delay(200).duration(400)}>
                <SectionTitle title={`Top ${label.plural.toLowerCase()}`} />
                <Card style={{ paddingVertical: 6 }}>
                  {d.top.map((x, i) => (
                    <View key={x.id} style={[styles.topRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.colors.border }]}>
                      <View style={[styles.rank, { backgroundColor: i === 0 ? t.brand.secondary : t.colors.primarySoft }]}>
                        <T variant="label" color={i === 0 ? t.colors.onSecondary : t.colors.primaryInk}>
                          {i + 1}
                        </T>
                      </View>
                      <T variant="bodyStrong" style={{ flex: 1 }} numberOfLines={1}>
                        {x.title}
                      </T>
                      <T variant="label" tone="muted">
                        {x.enrolled} enrolled
                      </T>
                    </View>
                  ))}
                </Card>
              </Animated.View>
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function Tile({ icon, value, label }: { icon: keyof typeof Ionicons.glyphMap; value: string; label: string }) {
  const t = useTheme();
  return (
    <View style={[styles.tile, { backgroundColor: t.colors.card }, t.shadow.card]}>
      <View style={[styles.tileIcon, { backgroundColor: t.colors.primarySoft }]}>
        <Ionicons name={icon} size={18} color={t.colors.primaryInk} />
      </View>
      <T variant="title" style={{ marginTop: 10 }}>
        {value}
      </T>
      <T variant="caption" tone="muted" numberOfLines={1}>
        {label}
      </T>
    </View>
  );
}

/** Single-series horizontal bars: one hue, direct value labels in text ink, rounded data end. */
function BarList({ rows }: { rows: { key: string; label: string; value: number }[] }) {
  const t = useTheme();
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <>
      {rows.map((r) => (
        <View key={r.key} accessible accessibilityLabel={`${r.label}: ${r.value}`}>
          <View style={styles.barHead}>
            <T variant="caption" tone="muted">
              {r.label}
            </T>
            <T variant="label">{r.value.toLocaleString()}</T>
          </View>
          <View style={[styles.track, { backgroundColor: t.colors.primarySoft }]}>
            <View style={[styles.fill, { width: `${Math.max(2, (r.value / max) * 100)}%`, backgroundColor: t.brand.primary }]} />
          </View>
        </View>
      ))}
    </>
  );
}

/** 14-day columns anchored to a baseline; tap a column to read its value. */
function TrendBars({ data, unit }: { data: { day: string; n: number }[]; unit: string }) {
  const t = useTheme();
  const [sel, setSel] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.n));
  const total = data.reduce((s, d) => s + d.n, 0);
  const shown = sel !== null ? data[sel] : null;
  return (
    <View>
      <T variant="heading">{shown ? shown.n : total}</T>
      <T variant="caption" tone="muted">
        {shown ? `${unit} on ${shortDate(shown.day)}` : `${unit} in 14 days · tap a bar`}
      </T>
      <View style={styles.trend}>
        {data.map((d, i) => {
          const h = d.n === 0 ? 3 : Math.max(8, (d.n / max) * 110);
          const active = sel === i;
          return (
            <Pressable
              key={d.day}
              onPress={() => setSel(active ? null : i)}
              style={styles.trendHit}
              accessibilityRole="button"
              accessibilityLabel={`${shortDate(d.day)}: ${d.n} ${unit}`}>
              <View
                style={{
                  height: h,
                  borderTopLeftRadius: 4,
                  borderTopRightRadius: 4,
                  backgroundColor: d.n === 0 ? t.colors.border : t.brand.primary,
                  opacity: sel === null || active ? 1 : 0.35,
                }}
              />
            </Pressable>
          );
        })}
      </View>
      <View style={[styles.axis, { borderTopColor: t.colors.border }]}>
        <T variant="caption" tone="subtle">
          {shortDate(data[0]?.day)}
        </T>
        <T variant="caption" tone="subtle">
          Today
        </T>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: { flexGrow: 1, flexBasis: '45%', borderRadius: 22, padding: 16 },
  tileIcon: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  barHead: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  track: { height: 10, borderRadius: 5, overflow: 'hidden' },
  fill: { height: 10, borderRadius: 5 },
  trend: { flexDirection: 'row', alignItems: 'flex-end', height: 120, marginTop: 14 },
  trendHit: { flex: 1, paddingHorizontal: 2, justifyContent: 'flex-end', height: '100%' },
  axis: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, paddingTop: 6 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  rank: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
