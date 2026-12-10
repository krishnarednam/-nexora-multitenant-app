import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { useSession } from '@/state/session';
import { api } from './api';
import { qk } from './query';
import type { Item, Page } from './types';

/** Active company id — every query is keyed by it. */
export function useCid() {
  return useSession((s) => s.session?.company.id ?? '');
}

export type ItemFilters = { q?: string; status?: string; scope?: 'all' | 'mine' | 'assigned'; categoryId?: string };

export type Dashboard = {
  stats: Record<'total' | 'mine' | 'open' | 'done' | 'assigned_to_me' | 'out_of_stock' | 'new_this_week' | 'wishlist', number>;
  team: { users: number; employees: number; departments: number } | null;
  recent: {
    id: string; title: string; status: string; price: number | null; stock: number | null; dueDate: string | null;
    priority: string | null; attributes: Record<string, unknown>; createdAt: string; category: string | null; assigneeName: string | null;
  }[];
};

export function useDashboard() {
  const cid = useCid();
  return useQuery({ queryKey: qk.dashboard(cid), queryFn: () => api<Dashboard>('/v1/me/dashboard'), enabled: !!cid });
}

export function useItems(filters: ItemFilters) {
  const cid = useCid();
  return useInfiniteQuery({
    queryKey: qk.items(cid, filters),
    queryFn: ({ pageParam, signal }) =>
      api<Page<Item>>('/v1/items', { query: { ...filters, cursor: pageParam, limit: 20 }, signal }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    // Keep showing the previous results while a new search/filter loads (no flash, input keeps focus).
    placeholderData: keepPreviousData,
    enabled: !!cid,
  });
}

/** Seeds the detail screen from any list page already in cache, so it opens instantly. */
function findCachedItem(qc: ReturnType<typeof useQueryClient>, cid: string, id: string): Item | undefined {
  for (const [, data] of qc.getQueriesData<InfiniteData<Page<Item>>>({ queryKey: qk.itemsRoot(cid) })) {
    const hit = data?.pages.flatMap((p) => p.data).find((i) => i.id === id);
    if (hit) return hit;
  }
  return undefined;
}

export function useItem(id: string) {
  const cid = useCid();
  const qc = useQueryClient();
  return useQuery({
    queryKey: qk.item(cid, id),
    queryFn: () => api<{ data: Item }>(`/v1/items/${id}`).then((r) => r.data),
    placeholderData: () => findCachedItem(qc, cid, id),
    enabled: !!cid && !!id,
  });
}

export type ItemMeta = {
  categories: { id: string; name: string }[];
  assignees: { id: string; name: string; title: string | null }[];
  statuses: string[];
  mode: 'tasks' | 'catalog';
};

export function useItemMeta() {
  const cid = useCid();
  return useQuery({ queryKey: qk.itemMeta(cid), queryFn: () => api<ItemMeta>('/v1/items/meta'), enabled: !!cid, staleTime: 5 * 60_000 });
}

export type ItemInput = Partial<{
  title: string; description: string | null; categoryId: string | null; status: string; priority: string | null;
  price: number | null; stock: number | null; dueDate: string | null; assigneeId: string | null;
  attributes: Record<string, string | number | boolean>;
}>;

function patchItemEverywhere(qc: ReturnType<typeof useQueryClient>, cid: string, id: string, patch: (i: Item) => Item) {
  qc.setQueriesData<InfiniteData<Page<Item>>>({ queryKey: qk.itemsRoot(cid) }, (data) =>
    data ? { ...data, pages: data.pages.map((p) => ({ ...p, data: p.data.map((i) => (i.id === id ? patch(i) : i)) })) } : data,
  );
  qc.setQueryData<Item>(qk.item(cid, id), (i) => (i ? patch(i) : i));
}

export function useCreateItem() {
  const cid = useCid();
  const qc = useQueryClient();
  const user = useSession((s) => s.session?.user);
  return useMutation({
    mutationFn: (input: ItemInput) => api<{ data: Item }>('/v1/items', { method: 'POST', body: input }).then((r) => r.data),
    // Optimistic: the new item appears at the top of the default list immediately.
    onMutate: async (input) => {
      const key = qk.items(cid, { scope: 'all' });
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<InfiniteData<Page<Item>>>(key);
      const temp: Item = {
        id: `temp-${Date.now()}`, title: input.title ?? '', description: input.description ?? null, status: input.status ?? 'active',
        priority: (input.priority as Item['priority']) ?? null, price: input.price ?? null, stock: input.stock ?? null,
        dueDate: input.dueDate ?? null, imageUrl: null, attributes: input.attributes ?? {}, category: null, assignee: null,
        wishlisted: false, createdBy: { id: user?.id ?? '', name: user?.name ?? '' }, createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      if (prev) qc.setQueryData(key, { ...prev, pages: [{ ...prev.pages[0], data: [temp, ...prev.pages[0].data] }, ...prev.pages.slice(1)] });
      return { prev, key };
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(ctx.key, ctx.prev),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: qk.itemsRoot(cid) });
      qc.invalidateQueries({ queryKey: qk.dashboard(cid) });
      qc.invalidateQueries({ queryKey: qk.reports(cid) });
    },
  });
}

export function useUpdateItem(id: string) {
  const cid = useCid();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: ItemInput) => api<{ data: Item }>(`/v1/items/${id}`, { method: 'PATCH', body: input }).then((r) => r.data),
    onSuccess: (item) => {
      patchItemEverywhere(qc, cid, id, () => item);
      qc.invalidateQueries({ queryKey: qk.dashboard(cid) });
    },
  });
}

export function useDeleteItem() {
  const cid = useCid();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/v1/items/${id}`, { method: 'DELETE' }),
    onSuccess: (_r, id) => {
      qc.setQueriesData<InfiniteData<Page<Item>>>({ queryKey: qk.itemsRoot(cid) }, (data) =>
        data ? { ...data, pages: data.pages.map((p) => ({ ...p, data: p.data.filter((i) => i.id !== id) })) } : data,
      );
      qc.removeQueries({ queryKey: qk.item(cid, id) });
      qc.invalidateQueries({ queryKey: qk.dashboard(cid) });
      qc.invalidateQueries({ queryKey: qk.wishlist(cid) });
    },
  });
}

export function useToggleWishlist() {
  const cid = useCid();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, on }: { id: string; on: boolean }) =>
      api<void>(`/v1/me/wishlist/${id}`, { method: on ? 'PUT' : 'DELETE' }),
    onMutate: ({ id, on }) => {
      patchItemEverywhere(qc, cid, id, (i) => ({ ...i, wishlisted: on }));
    },
    onError: (_e, { id, on }) => patchItemEverywhere(qc, cid, id, (i) => ({ ...i, wishlisted: !on })),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: qk.wishlist(cid) });
      qc.invalidateQueries({ queryKey: qk.dashboard(cid) });
    },
  });
}

export function useWishlist() {
  const cid = useCid();
  return useInfiniteQuery({
    queryKey: qk.wishlist(cid),
    queryFn: ({ pageParam }) => api<Page<Item>>('/v1/me/wishlist', { query: { cursor: pageParam } }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: !!cid,
  });
}

export type Reports = {
  totals: { items: number; enrolled: number; avg_rating: number | null; hours: number };
  byStatus: { status: string; n: number }[];
  byCategory: { name: string; n: number; enrolled: number }[];
  trend: { day: string; n: number }[];
  top: { id: string; title: string; enrolled: number; rating: number | null }[];
};

export function useReports() {
  const cid = useCid();
  return useQuery({ queryKey: qk.reports(cid), queryFn: () => api<Reports>('/v1/me/reports'), enabled: !!cid });
}
