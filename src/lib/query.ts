import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './api';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Show cached data instantly, refresh in the background.
      staleTime: 30_000,
      gcTime: 10 * 60_000,
      retry: (count, err) => {
        if (err instanceof ApiError && err.status >= 400 && err.status < 500) return false;
        return count < 2;
      },
      refetchOnWindowFocus: false,
    },
    mutations: { retry: false },
  },
});

/**
 * Query keys always start with the company id so caches of two companies can never mix.
 * qk.items(cid, filters) → ['c', cid, 'items', filters]
 */
export const qk = {
  all: (cid: string) => ['c', cid] as const,
  dashboard: (cid: string) => ['c', cid, 'dashboard'] as const,
  items: (cid: string, filters?: object) => ['c', cid, 'items', filters ?? {}] as const,
  itemsRoot: (cid: string) => ['c', cid, 'items'] as const,
  item: (cid: string, id: string) => ['c', cid, 'item', id] as const,
  itemMeta: (cid: string) => ['c', cid, 'item-meta'] as const,
  wishlist: (cid: string) => ['c', cid, 'wishlist'] as const,
  reports: (cid: string) => ['c', cid, 'reports'] as const,
  admin: (cid: string, part: string, extra?: object) => ['c', cid, 'admin', part, extra ?? {}] as const,
  platform: (part: string) => ['platform', part] as const,
};
