import { createApp } from './app.js';
import { config } from './config.js';
import { pool } from './db.js';
import { logger } from './logger.js';
import { getRbac } from './rbac.js';

const app = createApp();

const server = app.listen(config.PORT, '0.0.0.0', async () => {
  logger.info(`Nexora API listening on :${config.PORT}`);
  // Warm the connection pool and the role cache so the first real request is fast.
  await getRbac().catch((err) => logger.error({ err }, 'rbac warm-up failed'));
});

const shutdown = () => {
  server.close(() => pool.end().finally(() => process.exit(0)));
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
