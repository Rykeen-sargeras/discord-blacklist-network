import { Events } from 'discord.js';
import { JOB_NAMES } from '@blacklist/config';
import { prisma } from '@blacklist/database';
import { client } from './client.js';
import { enforcementQueue } from './queue.js';
import { logger } from './logger.js';

export function registerEvents(): void {
  client.on(Events.ClientReady, (readyClient) => {
    logger.info({ user: readyClient.user.tag, guilds: readyClient.guilds.cache.size }, 'Discord bot ready');
  });

  client.on(Events.GuildMemberAdd, async (member) => {
    try {
      const [config, activeEntry] = await Promise.all([
        prisma.guildConfig.findUnique({ where: { guildId: member.guild.id } }),
        prisma.blacklistEntry.findFirst({
          where: {
            userId: member.id,
            status: 'ACTIVE',
            OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
          },
          select: { id: true },
        }),
      ]);
      if (!config?.active || !config.enforcementEnabled || !activeEntry) return;
      const attemptKey = `join:${member.guild.id}:${member.id}:${Date.now()}`;
      await enforcementQueue.add(
        JOB_NAMES.ENFORCE_MEMBER_JOIN,
        { guildId: member.guild.id, userId: member.id, attemptKey },
        { jobId: attemptKey.replaceAll(':', '-') },
      );
    } catch (error) {
      logger.error({ error, guildId: member.guild.id, userId: member.id }, 'Failed to queue member join enforcement');
    }
  });

  client.on(Events.GuildCreate, (guild) => {
    logger.info({ guildId: guild.id, guildName: guild.name }, 'Bot added to guild; enforcement remains disabled until dashboard setup');
  });

  client.on(Events.GuildDelete, async (guild) => {
    await prisma.guildConfig.updateMany({
      where: { guildId: guild.id },
      data: { active: false, enforcementEnabled: false, removedAt: new Date() },
    });
    logger.info({ guildId: guild.id }, 'Bot removed from guild; configuration disabled');
  });

  client.on(Events.Error, (error) => logger.error({ error }, 'Discord client error'));
  client.on(Events.Warn, (message) => logger.warn({ message }, 'Discord client warning'));
}
