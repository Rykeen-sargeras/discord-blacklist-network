import type { EmbedBuilder, Guild } from 'discord.js';
import type { GuildConfig } from '@blacklist/database';
import { prisma } from '@blacklist/database';
import { logger } from './logger.js';

export async function sendGuildEmbed(
  guild: Guild,
  config: GuildConfig,
  embed: EmbedBuilder,
): Promise<void> {
  if (!config.logChannelId) return;
  try {
    const channel = await guild.channels.fetch(config.logChannelId);
    if (!channel || !channel.isSendable()) {
      throw new Error('Configured log channel is missing or not sendable.');
    }
    await channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
    if (!config.botCanSendLogMessages) {
      await prisma.guildConfig.updateMany({
        where: { guildId: guild.id },
        data: { botCanSendLogMessages: true, lastHealthCheckAt: new Date() },
      });
    }
  } catch (error) {
    logger.warn({ error, guildId: guild.id, channelId: config.logChannelId }, 'Could not send guild log');
    await prisma.guildConfig.updateMany({
      where: { guildId: guild.id },
      data: { botCanSendLogMessages: false, lastHealthCheckAt: new Date() },
    });
  }
}
