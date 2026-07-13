import { Worker, type Job } from 'bullmq';
import IORedis from 'ioredis';
import {
  ENFORCEMENT_CONCURRENCY,
  JOB_NAMES,
  QUEUE_NAMES,
  env,
} from '@blacklist/config';
import { prisma, type EnforcementTrigger } from '@blacklist/database';
import { client } from './client.js';
import { buildBlacklistChangeEmbed } from './embeds.js';
import { enforceUser } from './enforcement.js';
import { sendGuildEmbed } from './guild-logging.js';
import { expireBlacklistEntries, updateGuildHealth } from './maintenance.js';
import { logger } from './logger.js';
import { enforcementQueue } from './queue.js';

interface SweepData { entryId: string; moderatorId?: string; trigger?: EnforcementTrigger; }
interface GuildData {
  entryId: string;
  guildId: string;
  moderatorId?: string;
  trigger: EnforcementTrigger;
  attemptKey: string;
}
interface JoinData { guildId: string; userId: string; attemptKey: string; }
interface BroadcastData { entryId: string; change: 'CREATED' | 'EDITED' | 'REMOVED' | 'EXPIRED'; note?: string; }

let worker: Worker | null = null;
let workerConnection: IORedis | null = null;

async function processJob(job: Job): Promise<unknown> {
  switch (job.name) {
    case JOB_NAMES.ENFORCE_BLACKLIST_ENTRY: {
      const data = job.data as SweepData;
      const entry = await prisma.blacklistEntry.findUnique({ where: { id: data.entryId } });
      if (!entry || entry.status !== 'ACTIVE') return { skipped: 'entry inactive' };
      const configs = await prisma.guildConfig.findMany({
        where: { active: true, enforcementEnabled: true },
        select: { guildId: true },
      });
      const trigger = data.trigger ?? 'BLACKLIST_ADDED';
      await Promise.all(configs.map((config) => enforcementQueue.add(
        JOB_NAMES.ENFORCE_GUILD,
        {
          entryId: entry.id,
          guildId: config.guildId,
          moderatorId: data.moderatorId,
          trigger,
          attemptKey: `${job.id ?? entry.id}:${config.guildId}:${trigger}`,
        } satisfies GuildData,
        { jobId: `guild-${job.id ?? entry.id}-${config.guildId}` },
      )));
      return { queuedGuilds: configs.length };
    }

    case JOB_NAMES.ENFORCE_GUILD: {
      const data = job.data as GuildData;
      const [entry, config] = await Promise.all([
        prisma.blacklistEntry.findUnique({ where: { id: data.entryId } }),
        prisma.guildConfig.findUnique({ where: { guildId: data.guildId } }),
      ]);
      if (!entry || !config || !config.active || !config.enforcementEnabled) return { skipped: true };
      const guild = await client.guilds.fetch(data.guildId);
      await enforceUser({ entry, config, guild, trigger: data.trigger, moderatorId: data.moderatorId, attemptKey: data.attemptKey });
      return { enforced: true };
    }

    case JOB_NAMES.ENFORCE_MEMBER_JOIN: {
      const data = job.data as JoinData;
      const [entry, config] = await Promise.all([
        prisma.blacklistEntry.findFirst({
          where: {
            userId: data.userId,
            status: 'ACTIVE',
            OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
          },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.guildConfig.findUnique({ where: { guildId: data.guildId } }),
      ]);
      if (!entry || !config || !config.active || !config.enforcementEnabled) return { skipped: true };
      const guild = await client.guilds.fetch(data.guildId);
      const member = await guild.members.fetch(data.userId).catch(() => undefined);
      await enforceUser({
        entry,
        config,
        guild,
        member,
        trigger: 'MEMBER_JOIN',
        attemptKey: data.attemptKey,
      });
      return { enforced: true };
    }

    case JOB_NAMES.GUILD_HEALTH_CHECK:
      await updateGuildHealth((job.data as { guildId: string }).guildId);
      return { checked: true };

    case JOB_NAMES.EXPIRE_ENTRIES:
      return { expired: await expireBlacklistEntries() };

    case JOB_NAMES.BROADCAST_BLACKLIST_CHANGE: {
      const data = job.data as BroadcastData;
      const entry = await prisma.blacklistEntry.findUnique({ where: { id: data.entryId } });
      if (!entry) return { skipped: 'entry missing' };
      const configs = await prisma.guildConfig.findMany({ where: { active: true, logChannelId: { not: null } } });
      let sent = 0;
      for (const config of configs) {
        try {
          const guild = await client.guilds.fetch(config.guildId);
          await sendGuildEmbed(guild, config, buildBlacklistChangeEmbed({ entry, change: data.change, note: data.note }));
          sent += 1;
        } catch (error) {
          logger.warn({ error, guildId: config.guildId }, 'Blacklist change broadcast failed');
        }
      }
      return { sent };
    }

    default:
      throw new Error(`Unknown job name: ${job.name}`);
  }
}

export function startWorker(): Worker {
  if (worker) return worker;
  workerConnection = new IORedis(env.REDIS_URL, { maxRetriesPerRequest: null });
  worker = new Worker(QUEUE_NAMES.ENFORCEMENT, processJob, {
    connection: workerConnection,
    concurrency: ENFORCEMENT_CONCURRENCY,
    limiter: { max: 20, duration: 1_000 },
    metrics: { maxDataPoints: 24 * 60 },
  });
  worker.on('completed', (job) => logger.debug({ jobId: job.id, name: job.name }, 'Enforcement job completed'));
  worker.on('failed', (job, error) => logger.error({ jobId: job?.id, name: job?.name, error }, 'Enforcement job failed'));
  worker.on('error', (error) => logger.error({ error }, 'BullMQ worker error'));
  return worker;
}

export async function closeWorker(): Promise<void> {
  if (worker) {
    await worker.close();
    worker = null;
  }
  if (workerConnection) {
    await workerConnection.quit();
    workerConnection = null;
  }
}
