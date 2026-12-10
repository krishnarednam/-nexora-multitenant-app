import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { isPlatform } from './auth.js';
import { withDb } from './db.js';
import { badRequest, forbidden, notFound } from './http.js';
import { effectivePermissions } from './rbac.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      companyId?: string;
    }
  }
}

/**
 * Resolves which company a request acts on.
 * - Company accounts: ALWAYS the company in their token. A `companyId` they send is ignored.
 * - Platform admins: their session company, or another company via `?companyId=`,
 *   checked explicitly; permissions are recomputed against that company's features.
 */
export async function resolveCompany(req: Request, _res: Response, next: NextFunction) {
  const p = req.principal!;
  const requested = typeof req.query.companyId === 'string' ? req.query.companyId : undefined;

  if (!requested || requested === p.companyId) {
    req.companyId = p.companyId;
    return next();
  }
  if (!isPlatform(p)) return next(forbidden('You can only access your own company.'));
  if (!p.permissions.has('companies.read_all')) return next(forbidden());
  if (!z.string().uuid().safeParse(requested).success) return next(badRequest('Invalid company id.'));

  const exists = await withDb({ scope: 'platform' }, async (db) =>
    (await db.query('select 1 from companies where id = $1', [requested])).rowCount,
  );
  if (!exists) return next(notFound('Company not found.'));
  req.companyId = requested;
  req.principal = { ...p, permissions: await effectivePermissions(p.role, requested) };
  next();
}

/** Tenant DB scope for the resolved company. */
export const tenant = (req: Request) => ({ scope: 'tenant' as const, companyId: req.companyId! });
