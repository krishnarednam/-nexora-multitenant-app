import 'dotenv/config';
import { z } from 'zod';

const Env = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  DB_HOST: z.string().min(1),
  DB_PORT: z.coerce.number().default(5432),
  DB_USER: z.string().min(1),
  DB_NAME: z.string().default('postgres'),
  SUPABASE_DB_PASSWORD: z.string().min(1),
  DB_SSL: z.enum(['true', 'false']).default('true'),
  JWT_SECRET: z.string().min(32),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().default(15 * 60),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().default(30),
  // How long a just-rotated refresh token may be retried when its reply never reached the phone.
  REFRESH_RETRY_GRACE_SECONDS: z.coerce.number().default(120),
  CORS_ORIGINS: z.string().default('*'),
  PUBLIC_BASE_URL: z.string().optional(),
});

const parsed = Env.safeParse(process.env);
if (!parsed.success) {
  // Print only the names of missing/invalid variables, never their values.
  const names = parsed.error.issues.map((i) => i.path.join('.')).join(', ');
  throw new Error(`Invalid server environment: ${names}. See server/.env.example.`);
}

export const config = parsed.data;
export const isProd = config.NODE_ENV === 'production';
