// Seeds the demo tenants. Re-runnable: demo companies are deleted (cascade) and recreated.
// Runs as the database owner, outside the API's RLS-restricted role.
import bcrypt from 'bcryptjs';
import { pool } from '../db.js';
import { companies, platformAdmins } from './seed-data.js';

const ROUNDS = 10;

async function main() {
  const db = await pool.connect();
  try {
    await db.query('begin');
    await db.query('delete from companies where code = any($1)', [companies.map((c) => c.code)]);
    await db.query('delete from platform_admins where email = any($1)', [platformAdmins.map((a) => a.email)]);

    for (const a of platformAdmins) {
      await db.query(
        `insert into platform_admins (email, full_name, password_hash, role_key) values ($1, $2, $3, $4)`,
        [a.email, a.name, await bcrypt.hash(a.password, ROUNDS), a.role],
      );
    }

    for (const c of companies) {
      const { rows: [company] } = await db.query(
        `insert into companies (code, name, tagline, industry, item_label_singular, item_label_plural, support_email, sort_order)
         values ($1, $2, $3, $4, $5, $6, $7, $8) returning id`,
        [c.code, c.name, c.tagline, c.industry, c.itemSingular, c.itemPlural, c.supportEmail, c.sortOrder],
      );
      const cid: string = company.id;

      await db.query(
        `insert into company_branding (company_id, logo_url, logo_mark, primary_color, secondary_color, accent_color, surface_tint)
         values ($1, $2, $3, $4, $5, $6, $7)`,
        [cid, `/static/logos/${c.branding.logo}.svg`, c.branding.logo, c.branding.primary, c.branding.secondary,
          c.branding.accent, c.branding.surface],
      );

      for (const [key, enabled] of Object.entries(c.features)) {
        await db.query(`insert into company_features (company_id, feature_key, enabled) values ($1, $2, $3)`, [cid, key, enabled]);
      }

      const deptIds = new Map<string, string>();
      for (const name of c.departments) {
        const { rows } = await db.query(`insert into departments (company_id, name) values ($1, $2) returning id`, [cid, name]);
        deptIds.set(name, rows[0].id);
      }

      const catIds = new Map<string, string>();
      for (const name of c.categories) {
        const { rows } = await db.query(`insert into item_categories (company_id, name) values ($1, $2) returning id`, [cid, name]);
        catIds.set(name, rows[0].id);
      }

      const userIds = new Map<string, { id: string; name: string }>();
      let n = 1;
      for (const u of c.users) {
        const { rows } = await db.query(
          `insert into company_users (company_id, email, full_name, password_hash, role_key, department_id, title)
           values ($1, $2, $3, $4, $5, $6, $7) returning id`,
          [cid, u.email, u.name, await bcrypt.hash(u.password, ROUNDS), u.role, deptIds.get(u.department), u.title],
        );
        userIds.set(u.email, { id: rows[0].id, name: u.name });
        await db.query(
          `insert into employees (company_id, user_id, employee_code, full_name, email, designation, department_id, joined_on)
           values ($1, $2, $3, $4, $5, $6, $7, current_date - ($8 || ' days')::interval)`,
          [cid, rows[0].id, `${c.code}-${String(n).padStart(3, '0')}`, u.name, u.email, u.title, deptIds.get(u.department), 120 * n],
        );
        n++;
      }

      const admin = c.users.find((u) => u.role === 'user_admin')!;
      const creator = userIds.get(admin.email)!;
      // Spread creation times so "newest first" ordering and pagination look natural.
      const total = c.items.length;
      for (const [i, it] of c.items.entries()) {
        const assignee = it.assignee ? userIds.get(it.assignee)?.id : null;
        await db.query(
          `insert into items (company_id, category_id, title, description, status, priority, price, stock, due_date,
             assignee_id, attributes, created_by_id, created_by_name, created_at)
           values ($1, $2, $3, $4, $5, $6, $7, $8,
             case when $9::int is null then null else current_date + $9::int end,
             $10, $11, $12, $13, now() - ($14 || ' hours')::interval)`,
          [cid, catIds.get(it.category), it.title, it.description, it.status ?? 'active', it.priority ?? null,
            it.price ?? null, it.stock ?? null, it.dueInDays ?? null, assignee, JSON.stringify(it.attributes ?? {}),
            creator.id, creator.name, (total - i) * 7],
        );
      }
      console.log(`✓ ${c.name}: ${c.users.length} users, ${c.items.length} ${c.itemPlural.toLowerCase()}`);
    }

    await db.query('commit');
    console.log(`✓ ${platformAdmins.length} platform admins`);
  } catch (err) {
    await db.query('rollback');
    throw err;
  } finally {
    db.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
