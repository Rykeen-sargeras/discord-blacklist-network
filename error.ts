import { env } from '@blacklist/config';
import {
  DiscordPermissionBits,
  hasBit,
  type GuildChannelOption,
  type GuildHealth,
  type GuildRoleOption,
} from '@blacklist/shared';
import type { GuildConfig } from '@blacklist/database';
import {
  computeChannelPermissions,
  computeGuildPermissions,
  getGuildChannels,
  getGuildMember,
  getGuildRoles,
  isTextLogChannel,
} from './discord.js';

export async function inspectGuild(
  guildId: string,
  config?: Pick<GuildConfig, 'logChannelId' | 'lastHealthCheckAt'> | null,
): Promise<{ health: GuildHealth; channels: GuildChannelOption[]; roles: GuildRoleOption[] }> {
  const [discordRoles, discordChannels, botMember] = await Promise.all([
    getGuildRoles(guildId),
    getGuildChannels(guildId),
    getGuildMember(guildId, env.DISCORD_CLIENT_ID),
  ]);
  const botPermissions = computeGuildPermissions(guildId, botMember, discordRoles);
  const botHasBanPermission = hasBit(botPermissions, DiscordPermissionBits.BAN_MEMBERS);
  const botRolePosition = Math.max(
    0,
    ...discordRoles.filter((role) => botMember.roles.includes(role.id)).map((role) => role.position),
  );

  const channels = discordChannels.filter(isTextLogChannel).map((channel) => {
    const permissions = computeChannelPermissions(
      guildId,
      env.DISCORD_CLIENT_ID,
      botMember.roles,
      botPermissions,
      channel,
    );
    const botCanSend =
      hasBit(permissions, DiscordPermissionBits.VIEW_CHANNEL) &&
      hasBit(permissions, DiscordPermissionBits.SEND_MESSAGES) &&
      hasBit(permissions, DiscordPermissionBits.EMBED_LINKS);
    return { id: channel.id, name: channel.name ?? channel.id, botCanSend };
  });

  const logChannel = config?.logChannelId
    ? channels.find((channel) => channel.id === config.logChannelId)
    : null;
  const botCanSendLogMessages = Boolean(logChannel?.botCanSend);
  const roles = discordRoles
    .filter((role) => role.id !== guildId && !role.managed)
    .sort((a, b) => b.position - a.position)
    .map((role) => ({
      id: role.id,
      name: role.name,
      position: role.position,
      color: role.color,
      aboveBot: role.position >= botRolePosition,
    }));
  const highestRoleAboveBot = roles.find((role) => role.aboveBot) ?? null;

  const missingPermissions: string[] = [];
  if (!botHasBanPermission) missingPermissions.push('Ban Members');
  if (config?.logChannelId && !botCanSendLogMessages) missingPermissions.push('View/Send/Embed in log channel');

  return {
    health: {
      guildId,
      botHasBanPermission,
      botCanSendLogMessages,
      botRolePosition,
      highestRoleAboveBotName: highestRoleAboveBot?.name ?? null,
      hierarchyProblem: Boolean(highestRoleAboveBot),
      lastHealthCheckAt: config?.lastHealthCheckAt?.toISOString() ?? null,
      missingPermissions,
    },
    channels,
    roles,
  };
}
