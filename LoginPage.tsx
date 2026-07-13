import { PermissionFlagsBits } from 'discord.js';
import { JOB_NAMES } from '@blacklist/config';
import { prisma } from '@blacklist/database';
import { client } from './client.js';
import { enforcementQueue } from './queue.js';
import { logger } from './logger.js';

export async function updateGuildHealth(guildId: string): Promise<void> {
  const guild = await client.guilds.fetch(guildId);
  const config = await prisma.guildConfig.findUnique({ where: { guildId } });
  if (!config) return;
  const me = guild.members.me ?? await guild.members.fetchMe();
  let botCanSendLogMessages = false;
  if (config.logChannelId) {
    const channel = await guild.channels.fetch(config.logChannelId).catch(() => null);
    if (channel) {
      const permissions = channel.permissionsFor(me);
      botCanSendLogMessages = Boolean(
        permissions?.has(PermissionFlagsBits.ViewChannel) &&
        permissions.has(PermissionFlagsBits.SendMessages) &&
        permissions.has(PermissionFlagsBits.EmbedLinks),
      );
    }
  }
  await prisma.guildConfig.update({
    where: { guildId },
    data: {
      name: guild.name,
      iconUrl: guild.iconURL({ size: 128 }),
      botHasBanPermission: me.permissions.has(PermissionFlagsBits.BanMembers),
      botCanSendLogMessages,
      botRolePosition: me.roles.highest.position,
      lastHealthCheckAt: new Date(),
      active: true,
    },
  });
}

export async function updateAllGuildHealth(): Promise<void> {
  const configs = await prisma.guildConfig.findMany({ where: { active: true } });
  for (const config of configs) {
    try { await updateGuildHealth(config.guildId); }
    catch (error) {
      logger.warn({ error, guildId: config.guildId }, 'Guild health check failed');
      await prisma.guildConfig.updateMany({
        where: { guildId: config.guildId },
        data: { botHasBanPermission: false, botCanSendLogMessages: false, lastHealthCheckAt: new Date() },
      });
    }
  }
}

export async function expireBlacklistEntries(): Promise<number> {
  const entries = await prisma.blacklistEntry.findMany({
    where: { status: 'ACTIVE', expiresAt: { lte: new Date() } },
  });
  for (const entry of entries) {
    const removed = await prisma.$transaction(async (transaction) => {
      const item = await transaction.blacklistEntry.update({
        where: { id: entry.id },
        data: {
          status: 'REMOVED',
          removalReason: 'Automatic expiration',
          removedById: 'SYSTEM',
          removedAt: new Date(),
        },
      });
      await transaction.blacklistRevision.create({
        data: {
          entryId: entry.id,
          action: 'EXPIRED',
          changedById: 'SYSTEM',
          note: 'Entry reached its configured expiration time.',
        },
      });
      return item;
    });
    await enforcementQueue.add(JOB_NAMES.BROADCAST_BLACKLIST_CHANGE, {
      entryId: removed.id,
      change: 'EXPIRED',
      note: 'Entry expired automatically.',
    }, { jobId: `expired-${removed.id}` });
  }
  return entries.length;
}

export function startMaintenanceTimers(): () => void {
  const health = setInterval(() => void updateAllGuildHealth(), 30 * 60_000);
  const expiry = setInterval(() => void expireBlacklistEntries(), 5 * 60_000);
  health.unref();
  expiry.unref();
  void updateAllGuildHealth();
  void expireBlacklistEntries();
  return () => { clearInterval(health); clearInterval(expiry); };
}
