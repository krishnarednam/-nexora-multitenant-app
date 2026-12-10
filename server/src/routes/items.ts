import { Router, type Request } from 'express';
import { z } from 'zod';
import { requirePerm } from '../auth.js';
import { withDb, type Db } from '../db.js';
import { badRequest, decodeCursor, encodeCursor, forbidden, notFound, parse } from '../http.js';
import { getCompanyFeatures } from '../rbac.js';
import { tenant } from '../scope.js';
import { audit, auditBy } from '../services/audit.js';

export const itemsRouter = Router();

const TASK_STATUSES = ['todo', 'in_progress', 'done'] as const;
const CATALOG_STATUSES = ['active', 'draft', 'archived'] as const;

const ITEM_SELECT = `
  select i.id, i.title, i.description, i.status, i.priority, i.price, i.stock, i.due_date, i.image_url,
         i.attributes, i.created_at, i.updated_at, i.created_by_id, i.created_by_name,
         i.category_id, c.name as category, i.assignee_id, u.full_name as assignee_name,
         (w.item_id is not null) as wishlisted
    from items i
    left join item_categories c on c.id = i.category_id
    left join company_users u on u.id = i.assignee_id
    left join wishlist_items w on w.item_id = i.id and w.user_id = $2`;

export function itemDto(r: Record<string, any>) {
  return {
    id: r.id,
    title: r.title,
    description: r.description,
    status: r.status,
    priority: r.priority,
    price: r.price,
    stock: r.stock,
    dueDate: r.due_date,
    imageUrl: r.image_url,
    attributes: r.attributes ?? {},
    category: r.category_id ? { id: r.category_id, name: r.category } : null,
    assignee: r.assignee_id ? { id: r.assignee_id, name: r.assignee_name } : null,
    wishlisted: Boolean(r.wishlisted),
    createdBy: { id: r.created_by_id, name: r.created_by_name },
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

async function loadItem(db: Db, companyId: string, userId: string, id: string) {
  const { rows: [row] } = await db.query(`${ITEM_SELECT} where i.company_id = $1 and i.id = $3`, [companyId, userId, id]);
  return row;
}

const ListQuery = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  q: z.string().trim().max(80).optional(),
  status: z.string().max(20).optional(),
  categoryId: z.string().uuid().optional(),
  scope: z.enum(['all', 'mine', 'assigned']).default('all'),
});

/** Keyset-paginated list, newest first. */
itemsRouter.get('/', requirePerm('items.read'), async (req, res) => {
  const q = parse(ListQuery, req.query);
  const cursor = decodeCursor(q.cursor);
  const p = req.principal!;
  const rows = await withDb(tenant(req), async (db) => {
    const params: unknown[] = [req.companyId, p.userId];
    const where: string[] = ['i.company_id = $1'];
    if (cursor) {
      params.push(cursor.ts, cursor.id);
      where.push(`(i.created_at, i.id) < ($${params.length - 1}::timestamptz, $${params.length}::uuid)`);
    }
    if (q.q) {
      params.push(`%${q.q.replace(/[%_]/g, '\\$&')}%`);
      where.push(`(i.title ilike $${params.length} or i.description ilike $${params.length})`);
    }
    if (q.status) {
      params.push(q.status);
      where.push(`i.status = $${params.length}`);
    }
    if (q.categoryId) {
      params.push(q.categoryId);
      where.push(`i.category_id = $${params.length}`);
    }
    if (q.scope === 'mine') where.push('i.created_by_id = $2');
    if (q.scope === 'assigned') where.push('i.assignee_id = $2');
    params.push(q.limit + 1);
    const { rows } = await db.query(
      `${ITEM_SELECT} where ${where.join(' and ')} order by i.created_at desc, i.id desc limit $${params.length}`,
      params,
    );
    return rows;
  });
  const hasMore = rows.length > q.limit;
  const page = rows.slice(0, q.limit);
  const last = page[page.length - 1];
  res.json({
    data: page.map(itemDto),
    nextCursor: hasMore && last ? encodeCursor(last.created_at, last.id) : null,
  });
});

itemsRouter.get('/meta', requirePerm('items.read'), async (req, res) => {
  const features = await getCompanyFeatures(req.companyId!);
  const data = await withDb(tenant(req), async (db) => {
    const [cats, people] = await Promise.all([
      db.query('select id, name from item_categories where company_id = $1 order by name', [req.companyId]),
      features.task_assignment && req.principal!.permissions.has('items.assign')
        ? db.query(
            `select id, full_name as name, title from company_users
              where company_id = $1 and status = 'active' order by full_name`,
            [req.companyId],
          )
        : Promise.resolve({ rows: [] }),
    ]);
    return { categories: cats.rows, assignees: people.rows };
  });
  res.json({
    ...data,
    statuses: features.task_assignment ? TASK_STATUSES : CATALOG_STATUSES,
    mode: features.task_assignment ? 'tasks' : 'catalog',
  });
});

itemsRouter.get('/:id', requirePerm('items.read'), async (req, res) => {
  const id = parse(z.string().uuid(), req.params.id);
  const row = await withDb(tenant(req), (db) => loadItem(db, req.companyId!, req.principal!.userId, id));
  if (!row) throw notFound('This item does not exist in your company.');
  res.json({ data: itemDto(row) });
});

const ItemBody = z.object({
  title: z.string().trim().min(2, 'At least 2 characters.').max(120),
  description: z.string().trim().max(2000).optional().nullable(),
  categoryId: z.string().uuid().optional().nullable(),
  status: z.string().max(20).optional(),
  priority: z.enum(['low', 'medium', 'high']).optional().nullable(),
  price: z.coerce.number().min(0).max(10_000_000).optional().nullable(),
  stock: z.coerce.number().int().min(0).max(1_000_000).optional().nullable(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD.').optional().nullable(),
  assigneeId: z.string().uuid().optional().nullable(),
  attributes: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
});

/** Drops fields the company has not enabled; validates status for the company's item mode. */
async function sanitize(req: Request, body: z.infer<typeof ItemBody>, isCreate: boolean) {
  const f = await getCompanyFeatures(req.companyId!);
  const p = req.principal!;
  const out = { ...body };
  if (!f.item_pricing) {
    delete out.price;
    delete out.stock;
  }
  if (!f.task_assignment) {
    delete out.assigneeId;
    delete out.dueDate;
    delete out.priority;
  } else if (out.assigneeId !== undefined && !p.permissions.has('items.assign')) {
    throw forbidden('You cannot assign tasks.');
  }
  const allowed: readonly string[] = f.task_assignment ? TASK_STATUSES : CATALOG_STATUSES;
  if (out.status && !allowed.includes(out.status)) throw badRequest('Invalid status.', { fields: { status: 'Invalid status.' } });
  if (isCreate && !out.status) out.status = f.task_assignment ? 'todo' : 'active';
  return out;
}

itemsRouter.post('/', requirePerm('items.create'), async (req, res) => {
  const body = await sanitize(req, parse(ItemBody, req.body), true);
  const p = req.principal!;
  const row = await withDb(tenant(req), async (db) => {
    const { rows: [created] } = await db.query(
      `insert into items (company_id, category_id, title, description, status, priority, price, stock, due_date,
         assignee_id, attributes, created_by_id, created_by_name)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13) returning id`,
      [req.companyId, body.categoryId ?? null, body.title, body.description ?? null, body.status, body.priority ?? null,
        body.price ?? null, body.stock ?? null, body.dueDate ?? null, body.assigneeId ?? null,
        JSON.stringify(body.attributes ?? {}), p.userId, p.name],
    );
    await audit(db, auditBy(p, req.companyId!, 'item.create', 'item', created.id, { title: body.title }));
    return loadItem(db, req.companyId!, p.userId, created.id);
  });
  res.status(201).json({ data: itemDto(row) });
});

itemsRouter.patch('/:id', async (req, res) => {
  const id = parse(z.string().uuid(), req.params.id);
  const p = req.principal!;
  if (!p.permissions.has('items.update.any') && !p.permissions.has('items.update.own')) throw forbidden();
  const body = await sanitize(req, parse(ItemBody.partial(), req.body) as z.infer<typeof ItemBody>, false);

  const row = await withDb(tenant(req), async (db) => {
    const { rows: [existing] } = await db.query(
      'select created_by_id, assignee_id from items where company_id = $1 and id = $2 for update',
      [req.companyId, id],
    );
    if (!existing) throw notFound('This item does not exist in your company.');
    const ownsIt = existing.created_by_id === p.userId || existing.assignee_id === p.userId;
    if (!p.permissions.has('items.update.any') && !ownsIt) throw forbidden('You can only edit your own items.');

    const map: Record<string, string> = {
      title: 'title', description: 'description', categoryId: 'category_id', status: 'status', priority: 'priority',
      price: 'price', stock: 'stock', dueDate: 'due_date', assigneeId: 'assignee_id', attributes: 'attributes',
    };
    const sets: string[] = [];
    const params: unknown[] = [req.companyId, id];
    for (const [k, col] of Object.entries(map)) {
      const v = (body as Record<string, unknown>)[k];
      if (v === undefined) continue;
      params.push(k === 'attributes' ? JSON.stringify(v) : v);
      sets.push(`${col} = $${params.length}`);
    }
    if (sets.length) {
      await db.query(`update items set ${sets.join(', ')} where company_id = $1 and id = $2`, params);
      await audit(db, auditBy(p, req.companyId!, 'item.update', 'item', id, { fields: Object.keys(body) }));
    }
    return loadItem(db, req.companyId!, p.userId, id);
  });
  res.json({ data: itemDto(row) });
});

itemsRouter.delete('/:id', requirePerm('items.delete'), async (req, res) => {
  const id = parse(z.string().uuid(), req.params.id);
  await withDb(tenant(req), async (db) => {
    const { rowCount } = await db.query('delete from items where company_id = $1 and id = $2', [req.companyId, id]);
    if (!rowCount) throw notFound();
    await audit(db, auditBy(req.principal!, req.companyId!, 'item.delete', 'item', id));
  });
  res.status(204).end();
});
