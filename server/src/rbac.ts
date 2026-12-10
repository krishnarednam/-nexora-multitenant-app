// Role → permission map and per-company feature flags, cached in memory so
// authorization checks cost no database round trip on the hot path.
import { withDb } from './db.js';

export type RoleKey = 'super_admin' | 'org_admin' | 'user_admin' | 'user';
export const ROLE_RANK: Record<RoleKey, number> = { super_admin: 400, org_admin: 300, user_admin: 200, user: 100 };
export const PLATFORM_ROLES: RoleKey[] = ['super_admin', 'org_admin'];

type RbacData = {
  rolePerms: Map<string, Set<string>>;
  permFeature: Map<string, string | null>;
  roleNames: Map<string, string>;
};

let rbac: RbacData | null = null;
let rbacLoadedAt = 0;

export async function getRbac(): Promise<RbacData> {
  if (rbac && Date.now() - rbacLoadedAt < 5 * 60_000) return rbac;
  rbac = await withDb({ scope: 'auth' }, async (db) => {
    const [rp, p, r] = await Promise.all([
      db.query('select role_key, permission_key from role_permissions'),
      db.query('select key, feature_key from permissions'),
      db.query('select key, name from roles'),
    ]);
    const rolePerms = new Map<string, Set<string>>();
    for (const row of rp.rows) {
      if (!rolePerms.has(row.role_key)) rolePerms.set(row.role_key, new Set());
      rolePerms.get(row.role_key)!.add(row.permission_key);
    }
    return {
      rolePerms,
      permFeature: new Map(p.rows.map((x) => [x.key, x.feature_key])),
      roleNames: new Map(r.rows.map((x) => [x.key, x.name])),
    };
  });
  rbacLoadedAt = Date.now();
  return rbac;
}

const featureCache = new Map<string, { at: number; features: Record<string, boolean> }>();

export async function getCompanyFeatures(companyId: string): Promise<Record<string, boolean>> {
  const hit = featureCache.get(companyId);
  if (hit && Date.now() - hit.at < 30_000) return hit.features;
  const features = await withDb({ scope: 'tenant', companyId }, async (db) => {
    const { rows } = await db.query(
      `select f.key, coalesce(cf.enabled, false) as enabled
         from features f left join company_features cf on cf.feature_key = f.key and cf.company_id = $1`,
      [companyId],
    );
    return Object.fromEntries(rows.map((r) => [r.key, r.enabled as boolean]));
  });
  featureCache.set(companyId, { at: Date.now(), features });
  return features;
}

export function invalidateCompanyFeatures(companyId: string) {
  featureCache.delete(companyId);
}

/** Effective permissions = role permissions whose feature (if any) is enabled for the company. */
export async function effectivePermissions(role: string, companyId: string): Promise<Set<string>> {
  const [{ rolePerms, permFeature }, features] = await Promise.all([getRbac(), getCompanyFeatures(companyId)]);
  const out = new Set<string>();
  for (const perm of rolePerms.get(role) ?? []) {
    const feature = permFeature.get(perm);
    if (!feature || features[feature]) out.add(perm);
  }
  return out;
}
