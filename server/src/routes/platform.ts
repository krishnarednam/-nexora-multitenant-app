import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { isPlatform, requirePerm } from '../auth.js';
import { withDb } from '../db.js';
import { badRequest, forbidden, parse } from '../http.js';
import { invalidateCompanyFeatures } from '../rbac.js';
import { audit, auditBy } from '../services/audit.js';
import { COMPANY_SELECT, companyDto } from '../services/session.js';

/** Cross-company administration: Super Admin and Organization Admin only. */
export const platformRouter = Router();

platformRouter.use((req, _res, next) => (isPlatform(req.principal!) ? next() : next(forbidden())));

const platform = { scope: 'platform' as const };

platformRouter.get('/overview', requirePerm('companies.read_all'), async (_req, res) => {
  const data = await withDb(platform, async (db) => {
    const { rows } = await db.query(
      `select c.id, c.name, c.code::text, c.status, b.primary_color,
              (select count(*) from company_users u where u.company_id = c.id) as users,
              (select count(*) from items i where i.company_id = c.id) as items,
              (select count(*) from items i where i.company_id = c.id and i.created_at > now() - interval '7 days') as items_this_week,
              (select max(created_at) from audit_logs a where a.company_id = c.id and a.action = 'auth.login') as last_login
         from companies c join company_branding b on b.company_id = c.id
        order by c.sort_order, c.name`,
    );
    const { rows: [admins] } = await db.query(`select count(*) as n from platform_admins where status = 'active'`);
    return { companies: rows, platformAdmins: Number(admins.n) };
  });
  res.json(data);
});

platformRouter.get('/companies', requirePerm('companies.read_all'), async (req, res) => {
  const rows = await withDb(platform, async (db) =>
    (await db.query(`${COMPANY_SELECT} order by c.sort_order, c.name`)).rows,
  );
  res.json({ data: rows.map((r) => ({ ...companyDto(req, r), status: r.status })) });
});

const Hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/);
const CompanyCreate = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{3,12}$/, 'Codes are 3–12 letters or numbers.'),
  name: z.string().trim().min(2).max(60),
  tagline: z.string().trim().max(120).optional().nullable(),
  industry: z.string().trim().min(2).max(60),
  itemSingular: z.string().trim().min(2).max(24).default('Item'),
  itemPlural: z.string().trim().min(2).max(24).default('Items'),
  primary: Hex,
  secondary: Hex,
  logoUrl: z.string().trim().url().optional().nullable(),
  features: z.record(z.string(), z.boolean()).default({}),
  admin: z.object({
    email: z.string().trim().toLowerCase().email(),
    name: z.string().trim().min(2).max(80),
    password: z.string().min(8).max(100),
  }).optional(),
});

/** Creates a tenant: company, branding, features and (optionally) its first User Admin. No rebuild needed. */
platformRouter.post('/companies', requirePerm('companies.create'), async (req, res) => {
  const b = parse(CompanyCreate, req.body);
  const adminHash = b.admin ? await bcrypt.hash(b.admin.password, 10) : null;
  const id = await withDb(platform, async (db) => {
    const { rows: [c] } = await db.query(
      `insert into companies (code, name, tagline, industry, item_label_singular, item_label_plural, sort_order)
       values ($1, $2, $3, $4, $5, $6, (select coalesce(max(sort_order), 0) + 1 from companies)) returning id`,
      [b.code, b.name, b.tagline ?? null, b.industry, b.itemSingular, b.itemPlural],
    );
    await db.query(
      `insert into company_branding (company_id, logo_url, primary_color, secondary_color, accent_color, surface_tint)
       values ($1, $2, $3, $4, $3, '#F7F7F8')`,
      [c.id, b.logoUrl ?? null, b.primary, b.secondary],
    );
    const known = (await db.query('select key from features')).rows.map((r) => r.key as string);
    for (const key of known) {
      await db.query('insert into company_features (company_id, feature_key, enabled) values ($1, $2, $3)', [
        c.id, key, Boolean(b.features[key]),
      ]);
    }
    for (const name of ['General']) {
      await db.query('insert into item_categories (company_id, name) values ($1, $2)', [c.id, name]);
    }
    if (b.admin && adminHash) {
      await db.query(
        `insert into company_users (company_id, email, full_name, password_hash, role_key, title)
         values ($1, $2, $3, $4, 'user_admin', 'Administrator')`,
        [c.id, b.admin.email, b.admin.name, adminHash],
      );
    }
    await audit(db, auditBy(req.principal!, c.id, 'company.create', 'company', c.id, { code: b.code, name: b.name }));
    return c.id as string;
  });
  res.status(201).json({ data: { id } });
});

platformRouter.patch('/companies/:id/status', requirePerm('companies.status'), async (req, res) => {
  const id = parse(z.string().uuid(), req.params.id);
  const b = parse(z.object({ status: z.enum(['active', 'inactive']) }), req.body);
  await withDb(platform, async (db) => {
    await db.query('update companies set status = $2 where id = $1', [id, b.status]);
    if (b.status === 'inactive') {
      await db.query('update refresh_tokens set revoked_at = now() where company_id = $1 and revoked_at is null', [id]);
    }
    await audit(db, auditBy(req.principal!, id, `company.${b.status === 'active' ? 'activate' : 'deactivate'}`, 'company', id));
  });
  invalidateCompanyFeatures(id);
  res.status(204).end();
});

// ---------------------------------------------------------------- platform admins
platformRouter.get('/admins', requirePerm('platform_admins.manage'), async (_req, res) => {
  const rows = await withDb(platform, async (db) =>
    (await db.query(
      `select id, email::text, full_name as name, role_key as role, status, last_login_at as "lastLoginAt", created_at as "createdAt"
         from platform_admins order by role_key desc, full_name`,
    )).rows,
  );
  res.json({ data: rows });
});

platformRouter.post('/admins', requirePerm('platform_admins.manage'), async (req, res) => {
  const b = parse(z.object({
    email: z.string().trim().toLowerCase().email(),
    name: z.string().trim().min(2).max(80),
    password: z.string().min(10, 'At least 10 characters.').max(100),
    role: z.enum(['org_admin', 'super_admin']),
  }), req.body);
  const hash = await bcrypt.hash(b.password, 10);
  const id = await withDb(platform, async (db) => {
    const { rows: [a] } = await db.query(
      `insert into platform_admins (email, full_name, password_hash, role_key) values ($1, $2, $3, $4) returning id`,
      [b.email, b.name, hash, b.role],
    );
    await audit(db, auditBy(req.principal!, req.principal!.companyId, 'platform_admin.create', 'platform_admin', a.id,
      { email: b.email, role: b.role }));
    return a.id as string;
  });
  res.status(201).json({ data: { id } });
});

platformRouter.patch('/admins/:id', requirePerm('platform_admins.manage'), async (req, res) => {
  const id = parse(z.string().uuid(), req.params.id);
  const b = parse(z.object({ status: z.enum(['active', 'inactive']) }), req.body);
  if (id === req.principal!.userId) throw badRequest('You cannot change your own status.');
  await withDb(platform, async (db) => {
    await db.query('update platform_admins set status = $2 where id = $1', [id, b.status]);
    if (b.status === 'inactive') {
      await db.query(
        `update refresh_tokens set revoked_at = now()
          where subject_type = 'platform_admin' and subject_id = $1 and revoked_at is null`, [id],
      );
    }
    await audit(db, auditBy(req.principal!, req.principal!.companyId, 'platform_admin.update', 'platform_admin', id, b));
  });
  res.status(204).end();
});
