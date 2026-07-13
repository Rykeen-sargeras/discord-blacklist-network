import { env } from '@blacklist/config';
import { disconnectPrisma, prisma } from '@blacklist/database';
import { createApp } from './app.js';
import { closeQueue } from './lib/queue.js';
import { logger } from './lib/logger.js';

const app = createApp();
const server = app.listen(env.PORT, '0.0.0.0', async () => {
  await prisma.$queryRaw`SELECT 1`;
  logger.info({ port: env.PORT }, 'API listening');
});

async function shutdown(signal: string): Promise<void> {
  logger.info({ signal }, 'Shutting down API');
  server.close(async () => {
    await Promise.allSettled([closeQueue(), disconnectPrisma()]);
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('unhandledRejection', (error) => logger.error({ error }, 'Unhandled rejection'));
process.on('uncaughtException', (error) => {
  logger.fatal({ error }, 'Uncaught exception');
  void shutdown('uncaughtException');
});
