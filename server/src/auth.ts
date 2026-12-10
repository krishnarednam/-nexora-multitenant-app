import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from './config.js';
import type { Db } from './db.js';
import { forbidden, unauthorized } from './http.js';
import { effectivePermissions, type RoleKey } from './rbac.js';

export type PrincipalKind = 'company_user' | 'platform_admin';

export type Principal = {
  userId: string;
  kind: PrincipalKind;
  companyId: string; // the company the session was opened in (active tenant)
  role: RoleKey;
  email: string;
  name: string;
  permissions: Set<string>;
};

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      principal?: Principal;
    }
  }
}

type AccessClaims = { sub: string; knd: PrincipalKind; cid: string; rol: RoleKey; eml: string; nam: string };

export function signAccessToken(p: Omit<Principal, 'permissions'>) {
  const claims: AccessClaims = { sub: p.userId, knd: p.kind, cid: p.companyId, rol: p.role, eml: p.email, nam: p.name };
  const token = jwt.sign(claims, config.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: config.ACCESS_TOKEN_TTL_SECONDS,
    issuer: 'nexora-api',
    audience: 'nexora-app',
  });
  return { token, expiresAt: Date.now() + config.ACCESS_TOKEN_TTL_SECONDS * 1000 };
}

const sha256 = (v: string) => crypto.createHash('sha256').update(v).digest('hex');

/** Opaque refresh token; only its hash is stored. */
export async function issueRefreshToken(
  db: Db,
  subject: { kind: PrincipalKind; userId: string; companyId: string },
  familyId: string = crypto.randomUUID(),
) {
  const raw = crypto.randomBytes(32).toString('base64url');
  const { rows } = await db.query(
    `insert into refresh_tokens (token_hash, family_id, subject_type, subject_id, company_id, expires_at)
     values ($1, $2, $3, $4, $5, now() + ($6 || ' days')::interval) returning id`,
    [sha256(raw), familyId, subject.kind, subject.userId, subject.companyId, config.REFRESH_TOKEN_TTL_DAYS],
  );
  return { raw, id: rows[0].id as string, familyId };
}

export async function findRefreshToken(db: Db, raw: string, companyId: string) {
  const { rows } = await db.query(
    `select id, family_id, subject_type, subject_id, company_id, expires_at, revoked_at
       from refresh_tokens where token_hash = $1 and company_id = $2`,
    [sha256(raw), companyId],
  );
  return rows[0] as
    | { id: string; family_id: string; subject_type: PrincipalKind; subject_id: string; company_id: string;
        expires_at: Date; revoked_at: Date | null }
    | undefined;
}

export async function revokeFamily(db: Db, familyId: string) {
  await db.query('update refresh_tokens set revoked_at = now() where family_id = $1 and revoked_at is null', [familyId]);
}

/** Verifies the bearer token and attaches the principal with effective permissions. */
export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return next(unauthorized());
  let claims: AccessClaims;
  try {
    claims = jwt.verify(token, config.JWT_SECRET, {
      algorithms: ['HS256'],
      issuer: 'nexora-api',
      audience: 'nexora-app',
    }) as AccessClaims;
  } catch {
    return next(unauthorized('Your session has expired.'));
  }
  req.principal = {
    userId: claims.sub,
    kind: claims.knd,
    companyId: claims.cid,
    role: claims.rol,
    email: claims.eml,
    name: claims.nam,
    permissions: await effectivePermissions(claims.rol, claims.cid),
  };
  next();
}

/** Requires every listed permission. */
export const requirePerm =
  (...perms: string[]) =>
  (req: Request, _res: Response, next: NextFunction) => {
    const p = req.principal;
    if (!p) return next(unauthorized());
    if (!perms.every((perm) => p.permissions.has(perm))) return next(forbidden());
    next();
  };

export const isPlatform = (p: Principal) => p.kind === 'platform_admin';
