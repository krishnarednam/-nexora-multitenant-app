import { Router } from 'express';
import { z } from 'zod';
import { requirePerm } from '../auth.js';
import { withDb } from '../db.js';
import { decodeCursor, encodeCursor, notFound, parse, unauthorized } from '../http.js';
import { tenant } from '../scope.js';
import { buildSession } from '../services/session.js';
import { itemDto } from './items.js';

export const meRouter = Router();

/** Current session payload (user, company, features, permissions). */
meRouter.get('/session', async (req, res) => {
  const p = req.principal!;
  const session = await withDb({ scope: 'auth', companyId: p.companyId }, (db) =>
    buildSession(req, db, { kind: p.kind, userId: p.userId, companyId: p.companyId }),
  );
  if (!session) throw unauthorized('Your account or company is no longer active.');
  res.json({ session });
});

/** Home dashboard: one round trip, numbers adapt to role and enabled features. */
meRouter.get('/dashboard', requirePerm('dashboard.read'), async (req, res) => {
  const p = req.principal!;
  const canSeeTeam = p.permissions.has('users.read');
  const data = await withDb(tenant(req), async (db) => {
    const [stats, recent, wish, team] = await Promise.all([
      db.query(
        `select count(*) as total,
                count(*) filter (where created_by_id = $2) as mine,
                count(*) filter (where status in ('todo', 'in_progress')) as open,
                count(*) filter (where status = 'done') as done,
                count(*) filter (where assignee_id = $2 and status <> 'done') as assigned_to_me,
                count(*) filter (where stock = 0) as out_of_stock,
                count(*) filter (where created_at > now() - interval '7 days') as new_this_week
           from items where company_id = $1`,
        [req.companyId, p.userId],
      ),
      db.query(
        `select i.id, i.title, i.status, i.price, i.stock, i.due_date, i.priority, i.attributes, i.created_at,
                c.name as category, u.full_name as assignee_name
           from items i left join item_categories c on c.id = i.category_id
           left join company_users u on u.id = i.assignee_id
          where i.company_id = $1 order by i.created_at desc, i.id desc limit 5`,
        [req.companyId],
      ),
      p.permissions.has('wishlist.use')
        ? db.query('select count(*) as n from wishlist_items where company_id = $1 and user_id = $2', [req.companyId, p.userId])
        : Promise.resolve({ rows: [{ n: 0 }] }),
      canSeeTeam
        ? db.query(
            `select (select count(*) from company_users where company_id = $1 and status = 'active') as users,
                    (select count(*) from employees where company_id = $1) as employees,
                    (select count(*) from departments where company_id = $1) as departments`,
            [req.companyId],
          )
        : Promise.resolve({ rows: [null] }),
    ]);
    return {
      stats: { ...stats.rows[0], wishlist: Number(wish.rows[0].n) },
      team: team.rows[0],
      recent: recent.rows.map((r) => ({
        id: r.id, title: r.title, status: r.status, price: r.price, stock: r.stock, dueDate: r.due_date,
        priority: r.priority, attributes: r.attributes, createdAt: r.created_at, category: r.category,
        assigneeName: r.assignee_name,
      })),
    };
  });
  res.json(data);
});

// ---------------------------------------------------------------- wishlist
meRouter.get('/wishlist', requirePerm('wishlist.use'), async (req, res) => {
  const q = parse(z.object({ cursor: z.string().optional(), limit: z.coerce.number().int().min(1).max(50).default(20) }), req.query);
  const cursor = decodeCursor(q.cursor);
  const p = req.principal!;
  const rows = await withDb(tenant(req), async (db) => {
    const params: unknown[] = [req.companyId, p.userId, q.limit + 1];
    let where = 'w.company_id = $1 and w.user_id = $2';
    if (cursor) {
      params.push(cursor.ts, cursor.id);
      where += ' and (w.created_at, w.item_id) < ($4::timestamptz, $5::uuid)';
    }
    const { rows } = await db.query(
      `select i.*, c.name as category, true as wishlisted, w.created_at as saved_at
         from wishlist_items w join items i on i.id = w.item_id
         left join item_categories c on c.id = i.category_id
        where ${where} order by w.created_at desc, w.item_id desc limit $3`,
      params,
    );
    return rows;
  });
  const hasMore = rows.length > q.limit;
  const page = rows.slice(0, q.limit);
  const last = page[page.length - 1];
  res.json({
    data: page.map(itemDto),
    nextCursor: hasMore && last ? encodeCursor(last.saved_at, last.id) : null,
  });
});

meRouter.put('/wishlist/:itemId', requirePerm('wishlist.use'), async (req, res) => {
  const itemId = parse(z.string().uuid(), req.params.itemId);
  await withDb(tenant(req), async (db) => {
    const { rowCount } = await db.query('select 1 from items where company_id = $1 and id = $2', [req.companyId, itemId]);
    if (!rowCount) throw notFound('This item does not exist in your company.');
    await db.query(
      `insert into wishlist_items (company_id, user_id, item_id) values ($1, $2, $3) on conflict do nothing`,
      [req.companyId, req.principal!.userId, itemId],
    );
  });
  res.status(204).end();
});

meRouter.delete('/wishlist/:itemId', requirePerm('wishlist.use'), async (req, res) => {
  const itemId = parse(z.string().uuid(), req.params.itemId);
  await withDb(tenant(req), (db) =>
    db.query('delete from wishlist_items where company_id = $1 and user_id = $2 and item_id = $3', [
      req.companyId, req.principal!.userId, itemId,
    ]),
  );
  res.status(204).end();
});

// ---------------------------------------------------------------- reports
meRouter.get('/reports', requirePerm('reports.read'), async (req, res) => {
  const data = await withDb(tenant(req), async (db) => {
    const [byStatus, byCategory, trend, top, totals] = await Promise.all([
      db.query(`select status, count(*) as n from items where company_id = $1 group by status order by n desc`, [req.companyId]),
      db.query(
        `select coalesce(c.name, 'Uncategorised') as name, count(*) as n,
                coalesce(sum((i.attributes->>'enrolled')::int), 0) as enrolled
           from items i left join item_categories c on c.id = i.category_id
          where i.company_id = $1 group by 1 order by n desc`,
        [req.companyId],
      ),
      db.query(
        `select to_char(d, 'YYYY-MM-DD') as day, count(i.id) as n
           from generate_series(current_date - 13, current_date, interval '1 day') d
           left join items i on i.company_id = $1 and i.created_at::date = d::date
          group by d order by d`,
        [req.companyId],
      ),
      db.query(
        `select id, title, attributes from items
          where company_id = $1 and attributes ? 'enrolled'
          order by (attributes->>'enrolled')::int desc nulls last limit 5`,
        [req.companyId],
      ),
      db.query(
        `select count(*) as items,
                coalesce(sum((attributes->>'enrolled')::int), 0) as enrolled,
                round(avg(nullif((attributes->>'rating')::numeric, 0)), 2) as avg_rating,
                coalesce(sum((attributes->>'hours')::numeric), 0) as hours
           from items where company_id = $1`,
        [req.companyId],
      ),
    ]);
    return {
      totals: totals.rows[0],
      byStatus: byStatus.rows,
      byCategory: byCategory.rows,
      trend: trend.rows,
      top: top.rows.map((r) => ({ id: r.id, title: r.title, enrolled: Number(r.attributes.enrolled ?? 0), rating: r.attributes.rating ?? null })),
    };
  });
  res.json(data);
});
