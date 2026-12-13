// Integration tests against the seeded database (npm run db:seed first).
// They prove the assessment's isolation rules, not just happy paths.
import crypto from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import { pool } from './db.js';
import { companies, platformAdmins } from './scripts/seed-data.js';

const app = createApp();
const pw = (code: string, email: string) =>
  companies.find((c) => c.code === code)!.users.find((u) => u.email === email)!.password;

async function login(companyCode: string, email: string, password: string) {
  return request(app).post('/v1/auth/login').send({ companyCode, email, password });
}
const bearer = (t: string) => ({ Authorization: `Bearer ${t}` });

let aster: { token: string; companyId: string; refresh: string };
let north: { token: string; companyId: string };

beforeAll(async () => {
  const a = await login('ASTER', 'alex@example.com', pw('ASTER', 'alex@example.com'));
  const n = await login('NORTH', 'alex@example.com', pw('NORTH', 'alex@example.com'));
  aster = { token: a.body.tokens.accessToken, companyId: a.body.session.company.id, refresh: a.body.tokens.refreshToken };
  north = { token: n.body.tokens.accessToken, companyId: n.body.session.company.id };
});
afterAll(() => pool.end());

describe('company directory', () => {
  it('lists active companies with branding', async () => {
    const r = await request(app).get('/v1/companies');
    expect(r.status).toBe(200);
    expect(r.body.data.map((c: { code: string }) => c.code)).toEqual(['ASTER', 'NORTH', 'VERTEX']);
    expect(r.body.data[0].branding.primary).toMatch(/^#/);
  });
  it('finds a company by code (case-insensitive) and rejects unknown codes', async () => {
    expect((await request(app).get('/v1/companies/vertex')).body.data.name).toBe('Vertex Learning');
    expect((await request(app).get('/v1/companies/NOPE1')).status).toBe(404);
  });
});

describe('tenant-aware login', () => {
  it('same email, different passwords: each works only in its own company', async () => {
    expect(aster.token).toBeTruthy();
    expect(north.token).toBeTruthy();
    // Aster's password must not open Northstar, and vice versa.
    expect((await login('NORTH', 'alex@example.com', pw('ASTER', 'alex@example.com'))).status).toBe(401);
    expect((await login('ASTER', 'alex@example.com', pw('NORTH', 'alex@example.com'))).status).toBe(401);
  });
  it('a user cannot log in to a company they do not belong to', async () => {
    expect((await login('VERTEX', 'priya@aster.example', pw('ASTER', 'priya@aster.example'))).status).toBe(401);
  });
  it('returns the session in the login response (one round trip)', async () => {
    const r = await login('ASTER', 'alex@example.com', pw('ASTER', 'alex@example.com'));
    expect(r.body.session.company.code).toBe('ASTER');
    expect(r.body.session.features.wishlist).toBe(true);
    expect(r.body.session.permissions).toContain('wishlist.use');
  });
});

describe('data isolation', () => {
  it('lists only the caller company items', async () => {
    const a = await request(app).get('/v1/items?limit=50').set(bearer(aster.token));
    const n = await request(app).get('/v1/items?limit=50').set(bearer(north.token));
    const aIds = new Set(a.body.data.map((i: { id: string }) => i.id));
    expect(a.body.data.length).toBeGreaterThan(0);
    expect(n.body.data.some((i: { id: string }) => aIds.has(i.id))).toBe(false);
  });
  it('cannot read another company item by id', async () => {
    const a = await request(app).get('/v1/items?limit=1').set(bearer(aster.token));
    const r = await request(app).get(`/v1/items/${a.body.data[0].id}`).set(bearer(north.token));
    expect(r.status).toBe(404);
  });
  it('ignores a forged companyId from a company user', async () => {
    const r = await request(app).get(`/v1/items?companyId=${aster.companyId}`).set(bearer(north.token));
    expect(r.status).toBe(403);
  });
  it('new items are saved for the creator company only', async () => {
    const created = await request(app).post('/v1/items').set(bearer(aster.token))
      .send({ title: 'Isolation test product', price: 10, stock: 1 });
    expect(created.status).toBe(201);
    const fromNorth = await request(app).get(`/v1/items/${created.body.data.id}`).set(bearer(north.token));
    expect(fromNorth.status).toBe(404);
    // clean up with an admin of Aster
    const admin = await login('ASTER', 'priya@aster.example', pw('ASTER', 'priya@aster.example'));
    await request(app).delete(`/v1/items/${created.body.data.id}`).set(bearer(admin.body.tokens.accessToken)).expect(204);
  });
  it('paginates with a cursor without duplicates', async () => {
    const p1 = await request(app).get('/v1/items?limit=10').set(bearer(aster.token));
    const p2 = await request(app).get(`/v1/items?limit=10&cursor=${p1.body.nextCursor}`).set(bearer(aster.token));
    const ids = [...p1.body.data, ...p2.body.data].map((i: { id: string }) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('features per company', () => {
  it('Aster has wishlist; Northstar does not', async () => {
    expect((await request(app).get('/v1/me/wishlist').set(bearer(aster.token))).status).toBe(200);
    expect((await request(app).get('/v1/me/wishlist').set(bearer(north.token))).status).toBe(403);
  });
  it('Vertex has reports; Aster does not', async () => {
    const v = await login('VERTEX', 'john@vertex.example', pw('VERTEX', 'john@vertex.example'));
    expect((await request(app).get('/v1/me/reports').set(bearer(v.body.tokens.accessToken))).status).toBe(200);
    expect((await request(app).get('/v1/me/reports').set(bearer(aster.token))).status).toBe(403);
  });
});

describe('roles', () => {
  it('a plain user cannot manage users', async () => {
    expect((await request(app).get('/v1/admin/users').set(bearer(aster.token))).status).toBe(403);
  });
  it('a user admin manages their own company only', async () => {
    const admin = await login('ASTER', 'priya@aster.example', pw('ASTER', 'priya@aster.example'));
    const t = admin.body.tokens.accessToken;
    expect((await request(app).get('/v1/admin/users').set(bearer(t))).status).toBe(200);
    expect((await request(app).get(`/v1/admin/users?companyId=${north.companyId}`).set(bearer(t))).status).toBe(403);
    expect((await request(app).get('/v1/platform/companies').set(bearer(t))).status).toBe(403);
    // cannot create another User Admin
    const r = await request(app).post('/v1/admin/users').set(bearer(t))
      .send({ email: 'x@aster.example', name: 'Xavier', password: 'Password#1', role: 'user_admin' });
    expect(r.status).toBe(403);
  });
  it('an organization admin can work across companies but cannot create companies', async () => {
    const ops = platformAdmins.find((a) => a.role === 'org_admin')!;
    const r = await login('ASTER', ops.email, ops.password);
    const t = r.body.tokens.accessToken;
    expect(r.body.session.user.role).toBe('org_admin');
    const other = await request(app).get(`/v1/admin/users?companyId=${north.companyId}`).set(bearer(t));
    expect(other.status).toBe(200);
    expect(other.body.data.every((u: { email: string }) => !u.email.endsWith('@aster.example'))).toBe(true);
    expect((await request(app).post('/v1/platform/companies').set(bearer(t)).send({})).status).toBe(403);
  });
});

describe('bad input gets a clear 400, never a 500', () => {
  const zero = '00000000-0000-4000-8000-000000000000';
  const post = (body: object) => request(app).post('/v1/items').set(bearer(north.token)).send({ title: 'Never saved', ...body });
  it('rejects a date that does not exist', async () => {
    const r = await post({ dueDate: '2026-02-31' });
    expect(r.status).toBe(400);
    expect(r.body.error.details.fields.dueDate).toMatch(/real date/);
  });
  it('rejects an unknown category and names the field', async () => {
    const r = await post({ categoryId: zero });
    expect(r.status).toBe(400);
    expect(r.body.error.details.fields.categoryId).toBeTruthy();
  });
  it('rejects an unknown assignee and names the field', async () => {
    const admin = await login('NORTH', 'ravi@northstar.example', pw('NORTH', 'ravi@northstar.example'));
    const r = await request(app).post('/v1/items').set(bearer(admin.body.tokens.accessToken)).send({ title: 'Never saved', assigneeId: zero });
    expect(r.status).toBe(400);
    expect(r.body.error.details.fields.assigneeId).toBeTruthy();
  });
  it('rejects a malformed cursor', async () => {
    const cursor = Buffer.from('2026-01-01T00:00:00Z|nope').toString('base64url');
    expect((await request(app).get(`/v1/items?cursor=${cursor}`).set(bearer(north.token))).status).toBe(400);
  });
});

describe('sessions', () => {
  it('issues a new JWT for every login, even two in the same second', async () => {
    const [a, b] = await Promise.all([1, 2].map(() => login('NORTH', 'meera@northstar.example', pw('NORTH', 'meera@northstar.example'))));
    const [ta, tb] = [a, b].map((r) => r.body.tokens.accessToken as string);
    expect(ta).not.toBe(tb);
    const claims = (t: string) => JSON.parse(Buffer.from(t.split('.')[1], 'base64url').toString());
    expect(claims(ta).jti).not.toBe(claims(tb).jti);
    // signing out of one login leaves the other signed in
    await request(app).post('/v1/auth/logout')
      .send({ refreshToken: a.body.tokens.refreshToken, companyId: a.body.session.company.id }).expect(204);
    expect((await request(app).get('/v1/items?limit=1').set(bearer(ta))).status).toBe(401);
    expect((await request(app).get('/v1/items?limit=1').set(bearer(tb))).status).toBe(200);
  });
  it('refuses a JWT that was changed, unsigned or signed with another key', async () => {
    const [head, payload, sig] = north.token.split('.');
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString());
    const enc = (v: object) => Buffer.from(JSON.stringify(v)).toString('base64url');
    const changed = enc({ ...claims, cid: aster.companyId });
    const otherKey = crypto.createHmac('sha256', 'x'.repeat(48)).update(`${head}.${payload}`).digest('base64url');
    for (const t of [`${head}.${changed}.${sig}`, `${enc({ alg: 'none', typ: 'JWT' })}.${payload}.`, `${head}.${payload}.${otherKey}`]) {
      expect((await request(app).get('/v1/items?limit=1').set(bearer(t))).status).toBe(401);
    }
  });
  it('rotates refresh tokens and rejects reuse', async () => {
    const r = await login('ASTER', 'alex@example.com', pw('ASTER', 'alex@example.com'));
    const first = r.body.tokens.refreshToken;
    const companyId = r.body.session.company.id;
    const rotated = await request(app).post('/v1/auth/refresh').send({ refreshToken: first, companyId });
    expect(rotated.status).toBe(200);
    const next = await request(app).post('/v1/auth/refresh').send({ refreshToken: rotated.body.tokens.refreshToken, companyId });
    expect(next.status).toBe(200);
    // the replacement was used, so replaying the old token is theft: refused, and the family dies
    expect((await request(app).post('/v1/auth/refresh').send({ refreshToken: first, companyId })).status).toBe(401);
    expect((await request(app).post('/v1/auth/refresh')
      .send({ refreshToken: next.body.tokens.refreshToken, companyId })).status).toBe(401);
  });
  it('survives a lost refresh reply, but only for a short time', async () => {
    const r = await login('ASTER', 'alex@example.com', pw('ASTER', 'alex@example.com'));
    const companyId = r.body.session.company.id;
    const refresh = (refreshToken: string) => request(app).post('/v1/auth/refresh').send({ refreshToken, companyId });
    const first = r.body.tokens.refreshToken;
    expect((await refresh(first)).status).toBe(200); // pretend this reply never arrived
    const retry = await refresh(first);
    expect(retry.status).toBe(200);
    const second = retry.body.tokens.refreshToken;
    expect((await refresh(second)).status).toBe(200);
    // same situation, but long after the rotation
    const hash = crypto.createHash('sha256').update(second).digest('hex');
    await pool.query(`update refresh_tokens set revoked_at = now() - interval '1 hour' where token_hash = $1`, [hash]);
    expect((await refresh(second)).status).toBe(401);
  });
  it('a logged-out token cannot be revived through the retry window', async () => {
    const r = await login('ASTER', 'alex@example.com', pw('ASTER', 'alex@example.com'));
    const companyId = r.body.session.company.id;
    const first = r.body.tokens.refreshToken;
    const rotated = await request(app).post('/v1/auth/refresh').send({ refreshToken: first, companyId });
    await request(app).post('/v1/auth/logout').send({ refreshToken: rotated.body.tokens.refreshToken, companyId }).expect(204);
    expect((await request(app).post('/v1/auth/refresh').send({ refreshToken: first, companyId })).status).toBe(401);
  });
  it('a refresh token cannot be used with another company id', async () => {
    const r = await request(app).post('/v1/auth/refresh').send({ refreshToken: aster.refresh, companyId: north.companyId });
    expect(r.status).toBe(401);
  });
  it('logout revokes the session', async () => {
    const r = await login('VERTEX', 'john@vertex.example', pw('VERTEX', 'john@vertex.example'));
    const body = { refreshToken: r.body.tokens.refreshToken, companyId: r.body.session.company.id };
    const token = r.body.tokens.accessToken;
    expect((await request(app).get('/v1/items?limit=1').set(bearer(token))).status).toBe(200);
    await request(app).post('/v1/auth/logout').send(body).expect(204);
    // the access token dies with the session, not 15 minutes later
    expect((await request(app).get('/v1/items?limit=1').set(bearer(token))).status).toBe(401);
    expect((await request(app).post('/v1/auth/refresh').send(body)).status).toBe(401);
  });
});
