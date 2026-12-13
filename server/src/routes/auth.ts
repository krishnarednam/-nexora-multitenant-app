import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import {
  claimLostRotation, findRefreshToken, issueRefreshToken, revokeFamily, signAccessToken, type PrincipalKind,
} from '../auth.js';
import { withDb } from '../db.js';
import { HttpError, parse, unauthorized } from '../http.js';
import type { RoleKey } from '../rbac.js';
import { audit } from '../services/audit.js';
import { buildSession } from '../services/session.js';

export const authRouter = Router();

// Compared against when the email is unknown, so response time does not reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync('nexora-timing-guard', 10);

const loginLimiter = rateLimit({
  windowMs: 5 * 60_000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: { code: 'rate_limited', message: 'Too many attempts. Please wait a few minutes.' } },
});

const LoginBody = z.object({
  companyCode: z.string().trim().min(3).max(12),
  email: z.string().trim().toLowerCase().email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.').max(200),
});

const invalidLogin = () =>
  new HttpError(401, 'invalid_credentials', 'Email or password is incorrect for this company.');

/**
 * Tenant-aware login: (company + email + password).
 * 1. A company account with that email in THIS company → its own password hash.
 * 2. Otherwise a platform account (Super / Organization Admin), which may open any company.
 */
authRouter.post('/login', loginLimiter, async (req, res) => {
  const body = parse(LoginBody, req.body);

  const result = await withDb({ scope: 'auth' }, async (db) => {
    const { rows: [company] } = await db.query(
      `select id, status from companies where code = $1`,
      [body.companyCode],
    );
    if (!company) throw new HttpError(404, 'company_not_found', 'No company found with that code.');
    if (company.status !== 'active') throw new HttpError(403, 'company_inactive', 'This company is not active.');

    // Scope the rest of the transaction to this company so RLS applies.
    await db.query(`select set_config('app.company_id', $1, true)`, [company.id]);

    const { rows: [cu] } = await db.query(
      `select id, password_hash, role_key, status, full_name, email::text
         from company_users where company_id = $1 and email = $2`,
      [company.id, body.email],
    );

    let subject: { kind: PrincipalKind; userId: string; companyId: string; role: RoleKey; name: string; email: string };
    if (cu) {
      const ok = await bcrypt.compare(body.password, cu.password_hash);
      if (!ok) {
        await audit(db, { companyId: company.id, actorType: 'anonymous', actorEmail: body.email, action: 'auth.login_failed' });
        return { error: invalidLogin() };
      }
      if (cu.status !== 'active') return { error: new HttpError(403, 'account_inactive', 'Your account is deactivated.') };
      subject = { kind: 'company_user', userId: cu.id, companyId: company.id, role: cu.role_key, name: cu.full_name, email: cu.email };
      await db.query('update company_users set last_login_at = now() where id = $1', [cu.id]);
    } else {
      const { rows: [pa] } = await db.query(
        `select id, password_hash, role_key, status, full_name, email::text from platform_admins where email = $1`,
        [body.email],
      );
      const ok = await bcrypt.compare(body.password, pa?.password_hash ?? DUMMY_HASH);
      if (!pa || !ok) {
        await audit(db, { companyId: company.id, actorType: 'anonymous', actorEmail: body.email, action: 'auth.login_failed' });
        return { error: invalidLogin() };
      }
      if (pa.status !== 'active') return { error: new HttpError(403, 'account_inactive', 'Your account is deactivated.') };
      subject = { kind: 'platform_admin', userId: pa.id, companyId: company.id, role: pa.role_key, name: pa.full_name, email: pa.email };
      await db.query('update platform_admins set last_login_at = now() where id = $1', [pa.id]);
    }

    const session = await buildSession(req, db, subject);
    if (!session) return { error: invalidLogin() };
    const refresh = await issueRefreshToken(db, subject);
    await audit(db, {
      companyId: company.id, actorType: subject.kind, actorId: subject.userId, actorEmail: subject.email,
      action: 'auth.login',
    });
    return { subject, session, refresh };
  });

  // Failed-login audit rows are committed above; the error is raised after commit.
  if ('error' in result) throw result.error;
  const access = signAccessToken(result.subject, result.refresh.familyId);
  res.json({
    tokens: { accessToken: access.token, accessTokenExpiresAt: access.expiresAt, refreshToken: result.refresh.raw },
    session: result.session,
  });
});

const RefreshBody = z.object({
  refreshToken: z.string().min(20).max(200),
  companyId: z.string().uuid(),
});

/** Rotates the refresh token and returns a fresh session (latest branding, features, permissions). */
authRouter.post('/refresh', async (req, res) => {
  const body = parse(RefreshBody, req.body);
  const result = await withDb({ scope: 'auth', companyId: body.companyId }, async (db) => {
    const rt = await findRefreshToken(db, body.refreshToken, body.companyId);
    if (!rt) return { error: unauthorized() };
    if (rt.revoked_at && !(await claimLostRotation(db, rt))) {
      // A rotated token was used again: likely stolen. Revoke the whole family.
      await revokeFamily(db, rt.family_id);
      return { error: unauthorized() };
    }
    if (new Date(rt.expires_at).getTime() < Date.now()) return { error: unauthorized('Your session has expired.') };

    const base = { kind: rt.subject_type, userId: rt.subject_id, companyId: rt.company_id };
    const session = await buildSession(req, db, base);
    if (!session) {
      await revokeFamily(db, rt.family_id);
      return { error: unauthorized('Your account or company is no longer active.') };
    }
    const next = await issueRefreshToken(db, base, rt.family_id);
    await db.query('update refresh_tokens set revoked_at = coalesce(revoked_at, now()), replaced_by = $2 where id = $1', [rt.id, next.id]);
    return {
      session,
      refresh: next,
      subject: { ...base, role: session.user.role, email: session.user.email, name: session.user.name },
    };
  });
  if ('error' in result) throw result.error;
  const access = signAccessToken(result.subject, result.refresh.familyId);
  res.json({
    tokens: { accessToken: access.token, accessTokenExpiresAt: access.expiresAt, refreshToken: result.refresh.raw },
    session: result.session,
  });
});

/** Revokes the session server-side. Works with an expired access token. */
authRouter.post('/logout', async (req, res) => {
  const body = parse(RefreshBody, req.body);
  await withDb({ scope: 'auth', companyId: body.companyId }, async (db) => {
    const rt = await findRefreshToken(db, body.refreshToken, body.companyId);
    if (!rt) return;
    await revokeFamily(db, rt.family_id);
    await audit(db, {
      companyId: rt.company_id, actorType: rt.subject_type, actorId: rt.subject_id,
      action: req.query.reason === 'switch' ? 'auth.switch_company' : 'auth.logout',
    });
  });
  res.status(204).end();
});
