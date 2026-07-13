import type { Request } from 'express';
import { prisma } from '@blacklist/database';
import { canManageGuild } from '@blacklist/shared';
import {
  ensureDiscordAccessToken,
  getGuildMember,
  getOAuthGuilds,
  type DiscordOAuthGuild,
} from './discord.js';
import { HttpError } from './http.js';

export async function getOAuthGuild(request: Request, guildId: string): Promise<DiscordOAuthGuild | null> {
  const accessToken = await ensureDiscordAccessToken(request);
  const guilds = await getOAuthGuilds(accessToken);
  return guilds.find((candidate) => candidate.id === guildId) ?? null;
}

export function oauthUserCanManageGuild(guild: DiscordOAuthGuild): boolean {
  return guild.owner || canManageGuild(guild.permissions);
}

export async function userHasDashboardRole(
  request: Request,
  guildId: string,
  configuredRoleIds?: string[],
): Promise<boolean> {
  const userId = request.session.discord?.id;
  if (!userId || !configuredRoleIds?.length) return false;
  try {
    const member = await getGuildMember(guildId, userId);
    return member.roles.some((roleId) => configuredRoleIds.includes(roleId));
  } catch {
    return false;
  }
}

export async function requireManagedOAuthGuild(request: Request, guildId: string): Promise<DiscordOAuthGuild> {
  const guild = await getOAuthGuild(request, guildId);
  if (!guild || !oauthUserCanManageGuild(guild)) {
    throw new HttpError(403, 'GUILD_PERMISSION_REQUIRED', 'Administrator or Manage Server permission is required.');
  }
  return guild;
}

export async function requireAccessibleOAuthGuild(request: Request, guildId: string): Promise<{
  guild: DiscordOAuthGuild;
  canManage: boolean;
}> {
  const guild = await getOAuthGuild(request, guildId);
  if (!guild) throw new HttpError(403, 'GUILD_ACCESS_REQUIRED', 'You do not have access to this server.');
  const canManage = oauthUserCanManageGuild(guild);
  if (canManage) return { guild, canManage: true };
  const config = await prisma.guildConfig.findUnique({ where: { guildId } });
  if (await userHasDashboardRole(request, guildId, config?.dashboardRoleIds)) {
    return { guild, canManage: false };
  }
  throw new HttpError(403, 'GUILD_ACCESS_REQUIRED', 'You do not have dashboard access for this server.');
}
