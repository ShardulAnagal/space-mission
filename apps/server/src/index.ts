import 'dotenv/config';
import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { createDb } from './db.js';

const config = loadConfig();
const db = createDb(config.databaseUrl);
const app = await buildApp({ config, db }, { logger: true });
if (!config.progressionLocksEnabled) {
  const message =
    'Review mode: PROGRESSION_LOCKS_ENABLED=false, every MVP level is unlocked. Set it to true before deploying.';
  if (config.production) app.log.error(message);
  else app.log.warn(message);
}

const shutdown = async (signal: string) => {
  app.log.info(`Received ${signal}, shutting down`);
  await app.close();
  await db.$disconnect();
  process.exit(0);
};
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

try {
  await app.listen({ host: config.host, port: config.port });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
