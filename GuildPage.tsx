import { Events } from 'discord.js';
import { env } from '@blacklist/config';
import { disconnectPrisma, prisma } from '@blacklist/database';
import { client } from './client.js';
import { registerEvents } from './events.js';
import { logger } from './logger.js';
import { startMaintenanceTimers } from './maintenance.js';
import { closeQueue } from './queue.js';
import { closeWorker, startWorker } from './worker.js';

registerEvents();

async function main(): Promise<void> {
  await prisma.$queryRaw`SELECT 1`;
  const ready = new Promise<void>((resolve) => client.once(Events.ClientReady, () => resolve()));
  await client.login(env.DISCORD_TOKEN);
  await ready;
  startWorker();
  const stopMaintenance = startMaintenanceTimers();

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, 'Shutting down bot');
    stopMaintenance();
    await Promise.allSettled([closeWorker(), closeQueue(), disconnectPrisma()]);
    client.destroy();
    process.exit(0);
  };
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

main().catch((error) => {
  logger.fatal({ error }, 'Bot failed to start');
  process.exit(1);
});
