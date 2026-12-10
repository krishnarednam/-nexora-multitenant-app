import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { isPlatform, requirePerm, type Principal } from '../auth.js';
import { withDb } from '../db.js';
import { badRequest, decodeCursor, encodeCursor, forbidden, notFound, parse } from '../http.js';
import { getRbac, invalidateCompanyFeatures } from '../rbac.js';
import { tenant } from '../scope.js';
import { audit, auditBy } from '../services/audit.js';
import { COMPANY_SELECT, companyDto } from '../services/session.js';

/** Company administration. Acts on req.companyId (own company, or ?companyId= for platform admins). */
export const adminRouter = Router();

const Hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Use a hex colour like #1A2B3C.');
const Password = z.string().min(8, 'At least 8 characters.').max(100);

/** Which company roles may this principal grant? User Admins may only manage plain users. */
function assignableRoles(p: Principal): string[] {
  return isPlatform(p) ? ['user_admin', 'user'] : ['user'];
}

// ---------------------------------------------------------------- users
adminRouter.get('/users', requirePerm('users.read'), async (req, res) => {
  const q = parse(z.object({ q: z.string().trim().max(80).optional() }), req.query);
  const rows = await withDb(tenant(req), async (db) => {
    const params: unknown[] = [req.companyId];
    let where = 'u.company_id = $1';
    if (q.q) {
      params.push(`%${q.q}%`);
      where += ` and (u.full_name ilike $2 or u.email::text ilike $2)`;
    }
    return (
      await db.query(
        `select u.id, u.email::text, u.full_name, u.role_key, u.title, u.status, u.last_login_at, u.created_at,
                u.department_id, d.name as department
           from company_users u left join departments d on d.id = u.department_id
          where ${where} order by u.role_key = 'user_admin' desc, u.full_name limit 200`,
        params,
      )
    ).rows;
  });
  const { roleNames } = await getRbac();
  res.json({
    data: rows.map((u) => ({
      id: u.id, email: u.email, name: u.full_name, role: u.role_key, roleName: roleNames.get(u.role_key),
      title: u.title, status: u.status, department: u.department_id ? { id: u.department_id, name: u.department } : null,
      lastLoginAt: u.last_login_at, createdAt: u.created_at,
    })),
    assignableRoles: assignableRoles(req.principal!),
  });
});

const UserCreate = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.'),
  name: z.string().trim().min(2).max(80),
  password: Password,
  role: z.enum(['user_admin', 'user']),
  title: z.string().trim().max(80).optional().nullable(),
  departmentId: z.string().uuid().optional().nullable(),
});

adminRouter.post('/users', requirePerm('users.manage'), async (req, res) => {
  const body = parse(UserCreate, req.body);
  const p = req.principal!;
  if (!assignableRoles(p).includes(body.role)) throw forbidden('You cannot create users with that role.');
  const hash = await bcrypt.hash(body.password, 10);
  const id = await withDb(tenant(req), async (db) => {
    const { rows: [u] } = await db.query(
      `insert into company_users (company_id, email, full_name, password_hash, role_key, title, department_id)
       values ($1, $2, $3, $4, $5, $6, $7) returning id`,
      [req.companyId, body.email, body.name, hash, body.role, body.title ?? null, body.departmentId ?? null],
    );
    await audit(db, auditBy(p, req.companyId!, 'user.create', 'user', u.id, { email: body.email, role: body.role }));
    return u.id as string;
  });
  res.status(201).json({ data: { id } });
});

const UserPatch = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  role: z.enum(['user_admin', 'user']).optional(),
  status: z.enum(['active', 'inactive']).optional(),
  title: z.string().trim().max(80).optional().nullable(),
  departmentId: z.string().uuid().optional().nullable(),
  password: Password.optional(),
});

adminRouter.patch('/users/:id', requirePerm('users.manage'), async (req, res) => {
  const id = parse(z.string().uuid(), req.params.id);
  const body = parse(UserPatch, req.body);
  const p = req.principal!;
  if (body.role && !assignableRoles(p).includes(body.role)) throw forbidden('You cannot grant that role.');
  if (id === p.userId && (body.status === 'inactive' || body.role)) throw badRequest('You cannot change your own role or status.');
  const hash = body.password ? await bcrypt.hash(body.password, 10) : undefined;

  await withDb(tenant(req), async (db) => {
    const { rows: [target] } = await db.query(
      'select role_key from company_users where company_id = $1 and id = $2 for update', [req.companyId, id],
    );
    if (!target) throw notFound('User not found in this company.');
    // A User Admin can manage plain users only, never other User Admins.
    if (!isPlatform(p) && target.role_key !== 'user' && id !== p.userId) throw forbidden('You cannot edit this user.');

    const cols: Record<string, unknown> = {
      full_name: body.name, role_key: body.role, status: body.status, title: body.title,
      department_id: body.departmentId, password_hash: hash,
    };
    const sets: string[] = [];
    const params: unknown[] = [req.companyId, id];
    for (const [col, v] of Object.entries(cols)) {
      if (v === undefined) continue;
      params.push(v);
      sets.push(`${col} = $${params.length}`);
    }
    if (!sets.length) return;
    await db.query(`update company_users set ${sets.join(', ')} where company_id = $1 and id = $2`, params);
    if (body.status === 'inactive' || body.password) {
      // End their sessions everywhere.
      await db.query(
        `update refresh_tokens set revoked_at = now()
          where subject_type = 'company_user' and subject_id = $1 and revoked_at is null`, [id],
      );
    }
    const { password: _pw, ...changed } = body;
    await audit(db, auditBy(p, req.companyId!, 'user.update', 'user', id, { ...changed, passwordReset: Boolean(hash) }));
  });
  res.status(204).end();
});

// ---------------------------------------------------------------- departments
adminRouter.get('/departments', requirePerm('employees.read'), async (req, res) => {
  const rows = await withDb(tenant(req), async (db) =>
    (await db.query(
      `select d.id, d.name, count(e.id) as employees
         from departments d left join employees e on e.department_id = d.id
        where d.company_id = $1 group by d.id order by d.name`,
      [req.companyId],
    )).rows,
  );
  res.json({ data: rows });
});

adminRouter.post('/departments', requirePerm('departments.manage'), async (req, res) => {
  const body = parse(z.object({ name: z.string().trim().min(2).max(60) }), req.body);
  const row = await withDb(tenant(req), async (db) => {
    const { rows: [d] } = await db.query(
      'insert into departments (company_id, name) values ($1, $2) returning id, name', [req.companyId, body.name],
    );
    await audit(db, auditBy(req.principal!, req.companyId!, 'department.create', 'department', d.id, body));
    return d;
  });
  res.status(201).json({ data: row });
});

adminRouter.delete('/departments/:id', requirePerm('departments.manage'), async (req, res) => {
  const id = parse(z.string().uuid(), req.params.id);
  await withDb(tenant(req), async (db) => {
    await db.query('update company_users set department_id = null where company_id = $1 and department_id = $2', [req.companyId, id]);
    const { rowCount } = await db.query('delete from departments where company_id = $1 and id = $2', [req.companyId, id]);
    if (!rowCount) throw notFound();
    await audit(db, auditBy(req.principal!, req.companyId!, 'department.delete', 'department', id));
  });
  res.status(204).end();
});

// ---------------------------------------------------------------- employees
adminRouter.get('/employees', requirePerm('employees.read'), async (req, res) => {
  const q = parse(z.object({ q: z.string().trim().max(80).optional() }), req.query);
  const rows = await withDb(tenant(req), async (db) => {
    const params: unknown[] = [req.companyId];
    let where = 'e.company_id = $1';
    if (q.q) {
      params.push(`%${q.q}%`);
      where += ' and (e.full_name ilike $2 or e.employee_code ilike $2 or e.designation ilike $2)';
    }
    return (await db.query(
      `select e.id, e.employee_code, e.full_name, e.email::text, e.designation, e.joined_on, e.status,
              e.department_id, d.name as department, e.user_id
         from employees e left join departments d on d.id = e.department_id
        where ${where} order by e.employee_code limit 300`,
      params,
    )).rows;
  });
  res.json({
    data: rows.map((e) => ({
      id: e.id, code: e.employee_code, name: e.full_name, email: e.email, designation: e.designation,
      joinedOn: e.joined_on, status: e.status, hasAccount: Boolean(e.user_id),
      department: e.department_id ? { id: e.department_id, name: e.department } : null,
    })),
  });
});

const EmployeeBody = z.object({
  code: z.string().trim().min(2).max(20),
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email().optional().nullable(),
  designation: z.string().trim().max(80).optional().nullable(),
  departmentId: z.string().uuid().optional().nullable(),
  joinedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  status: z.enum(['active', 'inactive']).optional(),
});

adminRouter.post('/employees', requirePerm('employees.manage'), async (req, res) => {
  const b = parse(EmployeeBody, req.body);
  const row = await withDb(tenant(req), async (db) => {
    const { rows: [e] } = await db.query(
      `insert into employees (company_id, employee_code, full_name, email, designation, department_id, joined_on, status)
       values ($1, $2, $3, $4, $5, $6, $7, coalesce($8, 'active')) returning id`,
      [req.companyId, b.code, b.name, b.email ?? null, b.designation ?? null, b.departmentId ?? null, b.joinedOn ?? null,
        b.status ?? null],
    );
    await audit(db, auditBy(req.principal!, req.companyId!, 'employee.create', 'employee', e.id, { code: b.code }));
    return e;
  });
  res.status(201).json({ data: row });
});

adminRouter.patch('/employees/:id', requirePerm('employees.manage'), async (req, res) => {
  const id = parse(z.string().uuid(), req.params.id);
  const b = parse(EmployeeBody.partial(), req.body);
  await withDb(tenant(req), async (db) => {
    const cols: Record<string, unknown> = {
      employee_code: b.code, full_name: b.name, email: b.email, designation: b.designation,
      department_id: b.departmentId, joined_on: b.joinedOn, status: b.status,
    };
    const sets: string[] = [];
    const params: unknown[] = [req.companyId, id];
    for (const [col, v] of Object.entries(cols)) {
      if (v === undefined) continue;
      params.push(v);
      sets.push(`${col} = $${params.length}`);
    }
    if (!sets.length) return;
    const { rowCount } = await db.query(`update employees set ${sets.join(', ')} where company_id = $1 and id = $2`, params);
    if (!rowCount) throw notFound();
    await audit(db, auditBy(req.principal!, req.companyId!, 'employee.update', 'employee', id));
  });
  res.status(204).end();
});

// ---------------------------------------------------------------- company settings
adminRouter.get('/company', async (req, res) => {
  const p = req.principal!;
  const canView = ['company.profile.update', 'company.branding.update', 'company.features.update', 'users.read']
    .some((k) => p.permissions.has(k));
  if (!canView) throw forbidden();
  const data = await withDb(tenant(req), async (db) => {
    const [{ rows: [company] }, features] = await Promise.all([
      db.query(`${COMPANY_SELECT} where c.id = $1`, [req.companyId]),
      db.query(
        `select f.key, f.name, f.description, coalesce(cf.enabled, false) as enabled
           from features f left join company_features cf on cf.feature_key = f.key and cf.company_id = $1
          order by f.name`,
        [req.companyId],
      ),
    ]);
    return { company: companyDto(req, company), status: company.status, features: features.rows };
  });
  res.json({
    ...data,
    can: {
      editProfile: p.permissions.has('company.profile.update'),
      editBranding: p.permissions.has('company.branding.update'),
      editFeatures: p.permissions.has('company.features.update'),
    },
  });
});

adminRouter.patch('/company/profile', requirePerm('company.profile.update'), async (req, res) => {
  const b = parse(z.object({
    name: z.string().trim().min(2).max(60).optional(),
    tagline: z.string().trim().max(120).optional().nullable(),
    supportEmail: z.string().trim().email().optional().nullable(),
    itemSingular: z.string().trim().min(2).max(24).optional(),
    itemPlural: z.string().trim().min(2).max(24).optional(),
  }), req.body);
  // Renaming the company is a platform-level action.
  if (b.name && !isPlatform(req.principal!)) throw forbidden('Only platform admins can rename a company.');
  await withDb(tenant(req), async (db) => {
    await db.query(
      `update companies set name = coalesce($2, name), tagline = coalesce($3, tagline),
              support_email = coalesce($4, support_email), item_label_singular = coalesce($5, item_label_singular),
              item_label_plural = coalesce($6, item_label_plural)
        where id = $1`,
      [req.companyId, b.name ?? null, b.tagline ?? null, b.supportEmail ?? null, b.itemSingular ?? null, b.itemPlural ?? null],
    );
    await audit(db, auditBy(req.principal!, req.companyId!, 'company.profile_update', 'company', req.companyId, b));
  });
  res.status(204).end();
});

adminRouter.patch('/company/branding', requirePerm('company.branding.update'), async (req, res) => {
  const b = parse(z.object({
    primary: Hex.optional(), secondary: Hex.optional(), accent: Hex.optional(), surface: Hex.optional(),
    logoUrl: z.string().trim().url().max(500).optional().nullable(),
  }), req.body);
  // Branding writes are platform-scoped in RLS; the WHERE clause pins the company.
  await withDb({ scope: 'platform' }, async (db) => {
    await db.query(
      `update company_branding set primary_color = coalesce($2, primary_color), secondary_color = coalesce($3, secondary_color),
              accent_color = coalesce($4, accent_color), surface_tint = coalesce($5, surface_tint),
              logo_url = case when $6::boolean then $7 else logo_url end
        where company_id = $1`,
      [req.companyId, b.primary ?? null, b.secondary ?? null, b.accent ?? null, b.surface ?? null,
        b.logoUrl !== undefined, b.logoUrl ?? null],
    );
    await audit(db, auditBy(req.principal!, req.companyId!, 'company.branding_update', 'company', req.companyId, b));
  });
  res.status(204).end();
});

adminRouter.patch('/company/features', requirePerm('company.features.update'), async (req, res) => {
  const b = parse(z.record(z.string(), z.boolean()), req.body);
  await withDb({ scope: 'platform' }, async (db) => {
    const known = new Set((await db.query('select key from features')).rows.map((r) => r.key));
    for (const [key, enabled] of Object.entries(b)) {
      if (!known.has(key)) throw badRequest(`Unknown feature: ${key}`);
      await db.query(
        `insert into company_features (company_id, feature_key, enabled) values ($1, $2, $3)
         on conflict (company_id, feature_key) do update set enabled = excluded.enabled`,
        [req.companyId, key, enabled],
      );
    }
    await audit(db, auditBy(req.principal!, req.companyId!, 'company.features_update', 'company', req.companyId, b));
  });
  invalidateCompanyFeatures(req.companyId!);
  res.status(204).end();
});

// ---------------------------------------------------------------- audit log
adminRouter.get('/audit', requirePerm('audit.read'), async (req, res) => {
  const q = parse(z.object({ cursor: z.string().optional(), limit: z.coerce.number().int().min(1).max(50).default(30) }), req.query);
  const cursor = decodeCursor(q.cursor);
  const rows = await withDb(tenant(req), async (db) => {
    const params: unknown[] = [req.companyId, q.limit + 1];
    let where = 'company_id = $1';
    if (cursor) {
      params.push(cursor.ts, cursor.id);
      where += ' and (created_at, id::text) < ($3::timestamptz, $4)';
    }
    return (await db.query(
      `select id, actor_type, actor_email::text, action, entity, entity_id, meta, created_at
         from audit_logs where ${where} order by created_at desc, id::text desc limit $2`,
      params,
    )).rows;
  });
  const hasMore = rows.length > q.limit;
  const page = rows.slice(0, q.limit);
  const last = page[page.length - 1];
  res.json({
    data: page.map((r) => ({
      id: String(r.id), actorType: r.actor_type, actorEmail: r.actor_email, action: r.action,
      entity: r.entity, entityId: r.entity_id, meta: r.meta, createdAt: r.created_at,
    })),
    nextCursor: hasMore && last ? encodeCursor(last.created_at, String(last.id)) : null,
  });
});
