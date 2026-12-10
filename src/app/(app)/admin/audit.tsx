import { Ionicons } from '@expo/vector-icons';
import { FlashList } from '@shopify/flash-list';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { PageHeader, Screen } from '@/components/ui/Screen';
import { SkeletonList } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/States';
import { T } from '@/components/ui/Text';
import { useAdminTarget } from '@/lib/admin';
import { api } from '@/lib/api';
import { qk } from '@/lib/query';
import type { Page } from '@/lib/types';
import { useTheme } from '@/theme/ThemeProvider';

type Entry = { id: string; actorType: string; actorEmail: string | null; action: string; entity: string | null; meta: Record<string, unknown>; createdAt: string };

const ACTIONS: Record<string, [string, keyof typeof Ionicons.glyphMap]> = {
  'auth.login': ['Signed in', 'log-in-outline'],
  'auth.login_failed': ['Failed sign-in', 'warning-outline'],
  'auth.logout': ['Signed out', 'log-out-outline'],
  'auth.switch_company': ['Switched company', 'swap-horizontal'],
  'item.create': ['Created item', 'add-circle-outline'],
  'item.update': ['Updated item', 'create-outline'],
  'item.delete': ['Deleted item', 'trash-outline'],
  'user.create': ['Created user', 'person-add-outline'],
  'user.update': ['Updated user', 'person-outline'],
  'company.features_update': ['Changed features', 'toggle-outline'],
  'company.branding_update': ['Changed branding', 'color-palette-outline'],
  'company.profile_update': ['Edited profile', 'business-outline'],
};

export default function Audit() {
  const t = useTheme();
  const { companyId, companyName, query } = useAdminTarget();
  const q = useInfiniteQuery({
    queryKey: qk.admin(companyId, 'audit'),
    queryFn: ({ pageParam }) => api<Page<Entry>>('/v1/admin/audit', { query: { ...query, cursor: pageParam } }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (l) => l.nextCursor ?? undefined,
  });
  const rows = useMemo(() => q.data?.pages.flatMap((p) => p.data) ?? [], [q.data]);
  const header = <PageHeader back overline={companyName ?? 'Administration'} title="Audit log" subtitle="Who did what, and when" />;

  return (
    <Screen>
      {q.isPending ? (
        <View>
          {header}
          <View style={{ paddingHorizontal: 20 }}>
            <SkeletonList count={6} />
          </View>
        </View>
      ) : (
        <FlashList
          data={rows}
          keyExtractor={(r) => r.id}
          ListHeaderComponent={header}
          contentContainerStyle={{ paddingBottom: 40 }}
          onEndReached={() => q.hasNextPage && !q.isFetchingNextPage && q.fetchNextPage()}
          renderItem={({ item }) => {
            const [label, icon] = ACTIONS[item.action] ?? [item.action, 'ellipse-outline'];
            const danger = item.action.includes('failed') || item.action.includes('delete');
            return (
              <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 20, paddingVertical: 10 }}>
                <View style={{ width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: danger ? t.colors.dangerSoft : t.colors.primarySoft }}>
                  <Ionicons name={icon} size={18} color={danger ? t.colors.danger : t.colors.primaryInk} />
                </View>
                <View style={{ flex: 1 }}>
                  <T variant="bodyStrong">{label}</T>
                  <T variant="caption" tone="muted" numberOfLines={1}>
                    {item.actorEmail ?? 'System'}
                    {typeof item.meta?.title === 'string' ? ` · ${item.meta.title}` : ''}
                  </T>
                </View>
                <T variant="caption" tone="subtle">
                  {new Date(item.createdAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                </T>
              </View>
            );
          }}
          ListEmptyComponent={q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : <EmptyState icon="receipt-outline" title="No activity yet" />}
          ListFooterComponent={q.isFetchingNextPage ? <ActivityIndicator color={t.brand.primary} style={{ margin: 16 }} /> : null}
        />
      )}
    </Screen>
  );
}
