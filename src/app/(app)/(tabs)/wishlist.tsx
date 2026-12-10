import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useMemo } from 'react';
import { ActivityIndicator, RefreshControl, View } from 'react-native';
import { ItemCard } from '@/components/ItemCard';
import { PageHeader } from '@/components/ui/Screen';
import { SkeletonList } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/States';
import { TAB_BAR_SPACE } from '@/lib/format';
import { useToggleWishlist, useWishlist } from '@/lib/hooks';
import type { Item } from '@/lib/types';
import { useFeature, useSession } from '@/state/session';
import { useTheme } from '@/theme/ThemeProvider';

export default function Wishlist() {
  const t = useTheme();
  const label = useSession((s) => s.session?.company.itemLabel)!;
  const pricing = useFeature('item_pricing');
  const list = useWishlist();
  const toggle = useToggleWishlist();
  const items = useMemo(() => list.data?.pages.flatMap((p) => p.data) ?? [], [list.data]);
  const open = useCallback((i: Item) => router.push({ pathname: '/items/[id]', params: { id: i.id } }), []);
  const remove = useCallback((i: Item) => toggle.mutate({ id: i.id, on: !i.wishlisted }), [toggle]);

  const header = <PageHeader overline="Saved for later" title="Wishlist" subtitle={items.length ? `${items.length} saved ${label.plural.toLowerCase()}` : undefined} />;

  return (
    <View style={{ flex: 1, backgroundColor: t.colors.bg }}>
      <StatusBar style="dark" />
      {list.isPending ? (
        <View>
          {header}
          <View style={{ paddingHorizontal: 20 }}>
            <SkeletonList count={4} />
          </View>
        </View>
      ) : (
        <FlashList
          data={items}
          keyExtractor={(i) => i.id}
          ListHeaderComponent={header}
          contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE }}
          renderItem={({ item }) => (
            <View style={{ paddingHorizontal: 20, paddingBottom: 12 }}>
              <ItemCard item={item} mode="catalog" pricing={pricing} wishlist onPress={open} onToggleWishlist={remove} />
            </View>
          )}
          onEndReached={() => list.hasNextPage && !list.isFetchingNextPage && list.fetchNextPage()}
          refreshControl={<RefreshControl refreshing={list.isRefetching} onRefresh={() => void list.refetch()} tintColor={t.brand.primary} />}
          ListEmptyComponent={
            list.isError ? (
              <ErrorState error={list.error} onRetry={() => list.refetch()} />
            ) : (
              <EmptyState
                icon="heart-outline"
                title="Nothing saved yet"
                message={`Tap the heart on any ${label.singular.toLowerCase()} to keep it here.`}
                action={{ title: `Browse ${label.plural.toLowerCase()}`, icon: 'search', onPress: () => router.navigate('/items') }}
              />
            )
          }
          ListFooterComponent={list.isFetchingNextPage ? <ActivityIndicator color={t.brand.primary} style={{ margin: 16 }} /> : null}
        />
      )}
    </View>
  );
}
