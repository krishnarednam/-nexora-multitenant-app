import { Ionicons } from '@expo/vector-icons';
import { FlashList } from '@shopify/flash-list';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, RefreshControl, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ItemCard } from '@/components/ItemCard';
import { Chips } from '@/components/ui/Bits';
import { PressableScale } from '@/components/ui/Pressable';
import { IconButton, PageHeader } from '@/components/ui/Screen';
import { SkeletonList } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/States';
import { T } from '@/components/ui/Text';
import { STATUS_LABEL, TAB_BAR_SPACE } from '@/lib/format';
import { useItemMeta, useItems, useToggleWishlist, type ItemFilters } from '@/lib/hooks';
import type { Item } from '@/lib/types';
import { useCan, useFeature, useSession } from '@/state/session';
import { useTheme } from '@/theme/ThemeProvider';

type Filter = string; // 'all' | 'mine' | 'assigned' | status:<x>

function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

export default function Items() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ scope?: string }>();
  const label = useSession((s) => s.session?.company.itemLabel)!;
  const companyName = useSession((s) => s.session?.company.name);
  const can = useCan();
  const tasks = useFeature('task_assignment');
  const pricing = useFeature('item_pricing');
  const wishlist = useFeature('wishlist') && can('wishlist.use');
  const meta = useItemMeta();
  const toggle = useToggleWishlist();

  const [filter, setFilter] = useState<Filter>(params.scope === 'assigned' ? 'assigned' : 'all');
  const [search, setSearch] = useState('');
  const q = useDebounced(search.trim());

  // Arriving from the dashboard's "Assigned to me" tile pre-selects that filter.
  const [lastScope, setLastScope] = useState(params.scope);
  if (params.scope !== lastScope) {
    setLastScope(params.scope);
    if (params.scope === 'assigned') setFilter('assigned');
  }

  const filters: ItemFilters = useMemo(() => {
    const f: ItemFilters = { scope: 'all' };
    if (filter === 'mine' || filter === 'assigned') f.scope = filter;
    if (filter.startsWith('status:')) f.status = filter.slice(7);
    if (q) f.q = q;
    return f;
  }, [filter, q]);

  const list = useItems(filters);
  const items = useMemo(() => list.data?.pages.flatMap((p) => p.data) ?? [], [list.data]);

  const chipOptions = useMemo(
    () => [
      { value: 'all', label: 'All' },
      ...(tasks ? [{ value: 'assigned', label: 'Assigned to me' }] : []),
      { value: 'mine', label: 'Created by me' },
      ...(meta.data?.statuses ?? []).map((s) => ({ value: `status:${s}`, label: STATUS_LABEL[s] ?? s })),
    ],
    [tasks, meta.data?.statuses],
  );

  const open = useCallback((item: Item) => router.push({ pathname: '/items/[id]', params: { id: item.id } }), []);
  const onWish = useCallback((item: Item) => toggle.mutate({ id: item.id, on: !item.wishlisted }), [toggle]);
  const mode = tasks ? 'tasks' : 'catalog';

  const header = (
    <View>
      <PageHeader
        overline={companyName}
        title={label.plural}
        right={can('items.create') ? <IconButton icon="add" tone="primary" label={`Add ${label.singular}`} onPress={() => router.push('/items/new')} /> : undefined}
      />
      <View style={[styles.search, { backgroundColor: t.colors.card, borderColor: t.colors.border }, t.shadow.card]}>
        <Ionicons name="search" size={18} color={t.colors.textSubtle} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder={`Search ${label.plural.toLowerCase()}`}
          placeholderTextColor={t.colors.textSubtle}
          style={[styles.searchInput, { color: t.colors.text, fontFamily: t.fonts.medium }]}
          returnKeyType="search"
          accessibilityLabel={`Search ${label.plural}`}
          maxFontSizeMultiplier={1.3}
        />
        {search.length > 0 && (
          <PressableScale onPress={() => setSearch('')} hitSlop={10} accessibilityLabel="Clear search">
            <Ionicons name="close-circle" size={18} color={t.colors.textSubtle} />
          </PressableScale>
        )}
      </View>
      <Chips options={chipOptions} value={filter} onChange={setFilter} style={{ paddingVertical: 14 }} />
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: t.colors.bg }}>
      <StatusBar style="dark" />
      {list.isPending ? (
        <View>
          {header}
          <View style={{ paddingHorizontal: 20 }}>
            <SkeletonList count={5} />
          </View>
        </View>
      ) : (
        <FlashList
          data={items}
          keyExtractor={(i) => i.id}
          ListHeaderComponent={header}
          contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE + insets.bottom }}
          renderItem={({ item }) => (
            <View style={{ paddingHorizontal: 20, paddingBottom: 12 }}>
              <ItemCard item={item} mode={mode} pricing={pricing} wishlist={wishlist} onPress={open} onToggleWishlist={wishlist ? onWish : undefined} />
            </View>
          )}
          onEndReachedThreshold={0.4}
          onEndReached={() => list.hasNextPage && !list.isFetchingNextPage && list.fetchNextPage()}
          refreshControl={<RefreshControl refreshing={list.isRefetching && !list.isFetchingNextPage} onRefresh={() => void list.refetch()} tintColor={t.brand.primary} />}
          ListEmptyComponent={
            list.isError ? (
              <ErrorState error={list.error} onRetry={() => list.refetch()} />
            ) : q || filter !== 'all' ? (
              <EmptyState icon="search-outline" title="No matches" message="Try a different search or filter." action={{ title: 'Clear filters', onPress: () => { setSearch(''); setFilter('all'); } }} />
            ) : (
              <EmptyState
                icon="file-tray-outline"
                title={`No ${label.plural.toLowerCase()} yet`}
                message={`${label.plural} you add will appear here.`}
                action={can('items.create') ? { title: `Add ${label.singular.toLowerCase()}`, icon: 'add', onPress: () => router.push('/items/new') } : undefined}
              />
            )
          }
          ListFooterComponent={
            list.isFetchingNextPage ? (
              <ActivityIndicator color={t.brand.primary} style={{ marginVertical: 16 }} />
            ) : items.length > 0 && !list.hasNextPage ? (
              <T variant="caption" tone="subtle" align="center" style={{ marginVertical: 12 }}>
                {`You've reached the end · ${items.length} ${label.plural.toLowerCase()}`}
              </T>
            ) : null
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 20, paddingHorizontal: 16, height: 52, borderRadius: 16, borderWidth: 1 },
  searchInput: { flex: 1, fontSize: 15, height: 50 },
});
