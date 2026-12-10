import path from 'node:path';
import { fileURLToPath } from 'node:url';
import compression from 'compression';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { requireAuth } from './auth.js';
import { config } from './config.js';
import { errorHandler, notFound } from './http.js';
import { logger } from './logger.js';
import { adminRouter } from './routes/admin.js';
import { authRouter } from './routes/auth.js';
import { itemsRouter } from './routes/items.js';
import { meRouter } from './routes/me.js';
import { platformRouter } from './routes/platform.js';
import { publicRouter } from './routes/public.js';
import { resolveCompany } from './scope.js';

const publicDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public');

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({ origin: config.CORS_ORIGINS === '*' ? true : config.CORS_ORIGINS.split(',') }));
  app.use(compression());
  app.use(express.json({ limit: '100kb' }));
  if (config.NODE_ENV !== 'test') app.use(pinoHttp({ logger, autoLogging: { ignore: (req) => req.url === '/health' } }));

  // Logos and other public assets, cached aggressively (URLs change when assets change).
  app.use('/static', express.static(publicDir, { maxAge: '7d', immutable: false }));

  app.get('/health', (_req, res) => res.json({ ok: true, time: new Date().toISOString() }));

  app.use('/v1', publicRouter);
  app.use('/v1/auth', authRouter);

  // Everything below requires a valid session; the tenant is resolved from the token.
  app.use('/v1/me', requireAuth, resolveCompany, meRouter);
  app.use('/v1/items', requireAuth, resolveCompany, itemsRouter);
  app.use('/v1/admin', requireAuth, resolveCompany, adminRouter);
  app.use('/v1/platform', requireAuth, platformRouter);

  app.use((_req, _res, next) => next(notFound('Route not found.')));
  app.use(errorHandler);
  return app;
}
