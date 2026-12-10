import pg from 'pg';
import { config } from './config.js';

// Return numeric/bigint columns as JS numbers (prices, counts) instead of strings.
pg.types.setTypeParser(1700, (v) => (v === null ? null : Number(v)));
pg.types.setTypeParser(20, (v) => (v === null ? null : Number(v)));
// Keep DATE columns as 'YYYY-MM-DD' strings (no timezone shifting).
pg.types.setTypeParser(1082, (v) => v);

export const pool = new pg.Pool({
  host: config.DB_HOST,
  port: config.DB_PORT,
  user: config.DB_USER,
  database: config.DB_NAME,
  password: config.SUPABASE_DB_PASSWORD,
  ssl: config.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
  keepAlive: true,
});

export type Db = pg.PoolClient;

/**
 * Tenant context applied to every request transaction.
 * - tenant:   only rows of `companyId` are visible (RLS)
 * - platform: Super/Organization Admin, every company visible
 * - auth:     login/refresh lookups (platform_admins readable, tenant rows still scoped)
 */
export type DbScope = { scope: 'tenant' | 'platform' | 'auth'; companyId?: string | null };

/**
 * One connection runs one query at a time. Handlers may fire several queries with
 * Promise.all for readability; this queues them in order on the same transaction.
 */
function serialized(client: pg.PoolClient): Db {
  let chain: Promise<unknown> = Promise.resolve();
  const query = client.query.bind(client) as (...args: unknown[]) => Promise<unknown>;
  return new Proxy(client, {
    get(target, prop, receiver) {
      if (prop !== 'query') return Reflect.get(target, prop, receiver);
      return (...args: unknown[]) => {
        const run = chain.then(() => query(...args));
        chain = run.catch(() => undefined);
        return run;
      };
    },
  });
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Runs `fn` in a transaction as the restricted `app_api` role with the tenant
 * context set, so Postgres Row Level Security enforces isolation on every query.
 * The setup is sent as one round trip (values are validated, not user text).
 */
export async function withDb<T>(ctx: DbScope, fn: (db: Db) => Promise<T>): Promise<T> {
  const companyId = ctx.companyId ?? '';
  if (companyId && !UUID.test(companyId)) throw new Error('Invalid tenant id');
  if (!['tenant', 'platform', 'auth'].includes(ctx.scope)) throw new Error('Invalid scope');

  const client = await pool.connect();
  try {
    await client.query(
      `begin;
       select set_config('app.company_id', '${companyId}', true), set_config('app.scope', '${ctx.scope}', true);
       set local role app_api;`,
    );
    const result = await fn(serialized(client));
    await client.query('commit');
    return result;
  } catch (err) {
    await client.query('rollback').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}
