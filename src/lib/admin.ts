import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { api } from './api';
import { useCid } from './hooks';
import { qk } from './query';

/**
 * Admin screens act on the session company, or — for platform admins only — on
 * another company passed as ?companyId=. The server re-checks this on every call.
 */
export function useAdminTarget() {
  const params = useLocalSearchParams<{ companyId?: string; companyName?: string }>();
  const own = useCid();
  const companyId = params.companyId || own;
  const query: Record<string, string> = params.companyId ? { companyId: params.companyId } : {};
  return { companyId, companyName: params.companyName, foreign: companyId !== own, query };
}

export function useAdminQuery<T>(part: string, path: string, extra?: Record<string, string | undefined>) {
  const { companyId, query } = useAdminTarget();
  return useQuery({
    queryKey: qk.admin(companyId, part, extra),
    queryFn: () => api<T>(path, { query: { ...query, ...extra } }),
    enabled: !!companyId,
  });
}

export function useAdminMutation<V>(part: string | string[], fn: (vars: V, query: Record<string, string>) => Promise<unknown>) {
  const qc = useQueryClient();
  const { companyId, query } = useAdminTarget();
  return useMutation({
    mutationFn: (vars: V) => fn(vars, query),
    onSuccess: () => {
      for (const p of Array.isArray(part) ? part : [part]) qc.invalidateQueries({ queryKey: ['c', companyId, 'admin', p] });
      qc.invalidateQueries({ queryKey: qk.dashboard(companyId) });
      qc.invalidateQueries({ queryKey: ['platform'] });
    },
  });
}
