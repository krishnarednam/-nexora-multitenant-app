import { Router } from 'express';
import { z } from 'zod';
import { withDb } from '../db.js';
import { notFound, parse } from '../http.js';
import { COMPANY_SELECT, companyDto } from '../services/session.js';

/** Unauthenticated company directory used by the company picker. Only active companies. */
export const publicRouter = Router();

publicRouter.get('/companies', async (req, res) => {
  const rows = await withDb({ scope: 'auth' }, async (db) =>
    (await db.query(`${COMPANY_SELECT} where c.status = 'active' order by c.sort_order, c.name`)).rows,
  );
  res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
  res.json({ data: rows.map((r) => companyDto(req, r)) });
});

publicRouter.get('/companies/:code', async (req, res) => {
  const code = parse(z.string().trim().regex(/^[A-Za-z0-9]{3,12}$/, 'Codes are 3–12 letters or numbers.'), req.params.code);
  const row = await withDb({ scope: 'auth' }, async (db) =>
    (await db.query(`${COMPANY_SELECT} where c.code = $1 and c.status = 'active'`, [code])).rows[0],
  );
  if (!row) throw notFound('No active company found with that code.');
  res.set('Cache-Control', 'public, max-age=60');
  res.json({ data: companyDto(req, row) });
});
