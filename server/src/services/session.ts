import type { Request } from 'express';
import { config } from '../config.js';
import type { Db } from '../db.js';
import { effectivePermissions, getCompanyFeatures, getRbac, type RoleKey } from '../rbac.js';
import type { PrincipalKind } from '../auth.js';

export function baseUrl(req: Request) {
  return config.PUBLIC_BASE_URL || `${req.protocol}://${req.get('host')}`;
}

export function absoluteUrl(req: Request, url: string | null) {
  if (!url) return null;
  return url.startsWith('/') ? `${baseUrl(req)}${url}` : url;
}

/** Public shape of a company (directory, login screen, session). */
export function companyDto(req: Request, row: Record<string, any>) {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    tagline: row.tagline,
    industry: row.industry,
    supportEmail: row.support_email ?? null,
    itemLabel: { singular: row.item_label_singular, plural: row.item_label_plural },
    branding: {
      logoUrl: absoluteUrl(req, row.logo_url),
      logoMark: row.logo_mark,
      primary: row.primary_color,
      secondary: row.secondary_color,
      accent: row.accent_color ?? row.primary_color,
      surface: row.surface_tint ?? '#F7F7F8',
    },
    updatedAt: row.branding_updated_at ?? row.updated_at,
  };
}

export const COMPANY_SELECT = `
  select c.id, c.code::text, c.name, c.tagline, c.industry, c.item_label_singular, c.item_label_plural,
         c.support_email::text, c.status, c.updated_at,
         b.logo_url, b.logo_mark, b.primary_color, b.secondary_color, b.accent_color, b.surface_tint,
         b.updated_at as branding_updated_at
    from companies c join company_branding b on b.company_id = c.id`;

/**
 * Everything the app needs right after sign-in, in ONE payload:
 * user, active company (branding + labels), feature flags and effective permissions.
 */
export async function buildSession(
  req: Request,
  db: Db,
  subject: { kind: PrincipalKind; userId: string; companyId: string },
) {
  const companyQ = db.query(`${COMPANY_SELECT} where c.id = $1`, [subject.companyId]);
  const userQ =
    subject.kind === 'company_user'
      ? db.query(
          `select u.id, u.email::text, u.full_name, u.role_key, u.title, u.status, d.name as department
             from company_users u left join departments d on d.id = u.department_id
            where u.id = $1 and u.company_id = $2`,
          [subject.userId, subject.companyId],
        )
      : db.query(
          `select id, email::text, full_name, role_key, null as title, status, null as department
             from platform_admins where id = $1`,
          [subject.userId],
        );
  const [{ rows: [company] }, { rows: [user] }] = await Promise.all([companyQ, userQ]);
  if (!company || company.status !== 'active' || !user || user.status !== 'active') return null;

  const role = user.role_key as RoleKey;
  const [features, permissions, rbac] = await Promise.all([
    getCompanyFeatures(subject.companyId),
    effectivePermissions(role, subject.companyId),
    getRbac(),
  ]);

  return {
    user: {
      id: user.id,
      email: user.email,
      name: user.full_name,
      title: user.title,
      department: user.department,
      kind: subject.kind,
      role,
      roleName: rbac.roleNames.get(role) ?? role,
    },
    company: companyDto(req, company),
    features,
    permissions: [...permissions].sort(),
  };
}
