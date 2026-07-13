import crypto from 'node:crypto';
import type { Request } from 'express';
import { env } from '@blacklist/config';
import {
  DISCORD_API_BASE,
  DISCORD_CDN_BASE,
  DiscordPermissionBits,
  hasBit,
  OAUTH_SCOPES,
  parsePermissions,
} from '@blacklist/shared';
import { HttpError } from './http.js';

export interface DiscordUser {
  id: string;
  username: string;
  global_name: string | null;
  avatar: string | null;
  bot?: boolean;
}

export interface DiscordOAuthGuild {
  id: string;
  name: string;
  icon: string | null;
  owner: boolean;
  permissions: string;
}

export interface DiscordGuild {
  id: string;
  name: string;
  icon: string | null;
  owner_id: string;
}

export interface DiscordRole {
  id: string;
  name: string;
  permissions: string;
  position: number;
  color: number;
  managed: boolean;
}

export interface DiscordPermissionOverwrite {
  id: string;
  type: 0 | 1;
  allow: string;
  deny: string;
}

export interface DiscordChannel {
  id: string;
  guild_id?: string;
  name?: string;
  type: number;
  permission_overwrites?: DiscordPermissionOverwrite[];
}

export interface DiscordGuildMember {
  user?: DiscordUser;
  roles: string[];
}

export class DiscordApiError extends Error {
  public constructor(
    message: string,
    public readonly status: number,
    public readonly discordCode?: number,
    public readonly body?: unknown,
  ) {
    super(message);
    this.name = 'DiscordApiError';
  }
}

async function discordFetch<T>(
  path: string,
  init: RequestInit = {},
  auth?: { type: 'Bot' | 'Bearer'; token: string },
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('content-type')) {
    headers.set('content-type', 'application/json');
  }
  if (auth) headers.set('authorization', `${auth.type} ${auth.token}`);

  const response = await fetch(`${DISCORD_API_BASE}${path}`, {
    ...init,
    headers,
  });

  if (!response.ok) {
    let body: unknown;
    try { body = await response.json(); } catch { body = await response.text(); }
    const code = typeof body === 'object' && body && 'code' in body
      ? Number((body as { code: unknown }).code)
      : undefined;
    throw new DiscordApiError(`Discord API request failed: ${response.status}`, response.status, code, body);
  }

  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

async function tokenRequest(body: URLSearchParams): Promise<{
  access_token: string;
  refresh_token: string;
  expires_in: number;
  token_type: string;
  scope: string;
}> {
  const response = await fetch(`${DISCORD_API_BASE}/oauth2/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!response.ok) {
    throw new HttpError(401, 'OAUTH_EXCHANGE_FAILED', 'Discord login could not be completed.');
  }
  return response.json() as Promise<{
    access_token: string;
    refresh_token: string;
    expires_in: number;
    token_type: string;
    scope: string;
  }>;
}

export function makeOAuthState(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function makeDiscordAuthorizeUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: env.DISCORD_CLIENT_ID,
    response_type: 'code',
    redirect_uri: env.DISCORD_REDIRECT_URI,
    scope: OAUTH_SCOPES.join(' '),
    state,
    prompt: 'consent',
  });
  return `https://discord.com/oauth2/authorize?${params.toString()}`;
}

export async function exchangeDiscordCode(code: string) {
  return tokenRequest(new URLSearchParams({
    client_id: env.DISCORD_CLIENT_ID,
    client_secret: env.DISCORD_CLIENT_SECRET,
    grant_type: 'authorization_code',
    code,
    redirect_uri: env.DISCORD_REDIRECT_URI,
  }));
}

async function refreshDiscordToken(refreshToken: string) {
  return tokenRequest(new URLSearchParams({
    client_id: env.DISCORD_CLIENT_ID,
    client_secret: env.DISCORD_CLIENT_SECRET,
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
  }));
}

export async function ensureDiscordAccessToken(request: Request): Promise<string> {
  const session = request.session.discord;
  if (!session) throw new HttpError(401, 'AUTH_REQUIRED', 'Please sign in with Discord.');
  if (session.tokenExpiresAt > Date.now() + 60_000) return session.accessToken;

  const refreshed = await refreshDiscordToken(session.refreshToken);
  session.accessToken = refreshed.access_token;
  session.refreshToken = refreshed.refresh_token;
  session.tokenExpiresAt = Date.now() + refreshed.expires_in * 1000;
  return session.accessToken;
}

export async function getOAuthUser(accessToken: string): Promise<DiscordUser> {
  return discordFetch('/users/@me', {}, { type: 'Bearer', token: accessToken });
}

export async function getOAuthGuilds(accessToken: string): Promise<DiscordOAuthGuild[]> {
  return discordFetch('/users/@me/guilds?limit=200&with_counts=false', {}, { type: 'Bearer', token: accessToken });
}

export async function getBotGuilds(): Promise<DiscordOAuthGuild[]> {
  const guilds: DiscordOAuthGuild[] = [];
  let after: string | undefined;
  do {
    const params = new URLSearchParams({ limit: '200', with_counts: 'false' });
    if (after) params.set('after', after);
    const page = await discordFetch<DiscordOAuthGuild[]>(
      `/users/@me/guilds?${params.toString()}`,
      {},
      { type: 'Bot', token: env.DISCORD_TOKEN },
    );
    guilds.push(...page);
    after = page.length === 200 ? page.at(-1)?.id : undefined;
  } while (after);
  return guilds;
}

export async function getBotGuild(guildId: string): Promise<DiscordGuild> {
  return discordFetch(`/guilds/${guildId}`, {}, { type: 'Bot', token: env.DISCORD_TOKEN });
}

export async function getGuildChannels(guildId: string): Promise<DiscordChannel[]> {
  return discordFetch(`/guilds/${guildId}/channels`, {}, { type: 'Bot', token: env.DISCORD_TOKEN });
}

export async function getGuildRoles(guildId: string): Promise<DiscordRole[]> {
  return discordFetch(`/guilds/${guildId}/roles`, {}, { type: 'Bot', token: env.DISCORD_TOKEN });
}

export async function getGuildMember(guildId: string, userId: string): Promise<DiscordGuildMember> {
  return discordFetch(`/guilds/${guildId}/members/${userId}`, {}, { type: 'Bot', token: env.DISCORD_TOKEN });
}

export async function getDiscordUser(userId: string): Promise<DiscordUser | null> {
  try {
    return await discordFetch(`/users/${userId}`, {}, { type: 'Bot', token: env.DISCORD_TOKEN });
  } catch (error) {
    if (error instanceof DiscordApiError && error.status === 404) return null;
    throw error;
  }
}

export async function sendDiscordMessage(
  channelId: string,
  payload: Record<string, unknown>,
): Promise<unknown> {
  return discordFetch(`/channels/${channelId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ ...payload, allowed_mentions: { parse: [] } }),
  }, { type: 'Bot', token: env.DISCORD_TOKEN });
}

export function discordAvatarUrl(user: Pick<DiscordUser, 'id' | 'avatar'>): string | null {
  return user.avatar ? `${DISCORD_CDN_BASE}/avatars/${user.id}/${user.avatar}.png?size=128` : null;
}

export function discordGuildIconUrl(guild: Pick<DiscordOAuthGuild, 'id' | 'icon'>): string | null {
  return guild.icon ? `${DISCORD_CDN_BASE}/icons/${guild.id}/${guild.icon}.png?size=128` : null;
}

const ALL_PERMISSIONS = (1n << 64n) - 1n;

export function computeGuildPermissions(
  guildId: string,
  member: DiscordGuildMember,
  roles: DiscordRole[],
): bigint {
  const everyone = roles.find((role) => role.id === guildId);
  let permissions = parsePermissions(everyone?.permissions);
  for (const roleId of member.roles) {
    const role = roles.find((candidate) => candidate.id === roleId);
    if (role) permissions |= parsePermissions(role.permissions);
  }
  return hasBit(permissions, DiscordPermissionBits.ADMINISTRATOR) ? ALL_PERMISSIONS : permissions;
}

export function computeChannelPermissions(
  guildId: string,
  memberId: string,
  memberRoleIds: string[],
  basePermissions: bigint,
  channel: DiscordChannel,
): bigint {
  if (hasBit(basePermissions, DiscordPermissionBits.ADMINISTRATOR)) return ALL_PERMISSIONS;
  let permissions = basePermissions;
  const overwrites = channel.permission_overwrites ?? [];

  const everyone = overwrites.find((overwrite) => overwrite.type === 0 && overwrite.id === guildId);
  if (everyone) {
    permissions = permissions & ~parsePermissions(everyone.deny);
    permissions |= parsePermissions(everyone.allow);
  }

  let roleAllow = 0n;
  let roleDeny = 0n;
  for (const overwrite of overwrites) {
    if (overwrite.type === 0 && memberRoleIds.includes(overwrite.id)) {
      roleAllow |= parsePermissions(overwrite.allow);
      roleDeny |= parsePermissions(overwrite.deny);
    }
  }
  permissions = permissions & ~roleDeny;
  permissions |= roleAllow;

  const memberOverwrite = overwrites.find((overwrite) => overwrite.type === 1 && overwrite.id === memberId);
  if (memberOverwrite) {
    permissions = permissions & ~parsePermissions(memberOverwrite.deny);
    permissions |= parsePermissions(memberOverwrite.allow);
  }
  return permissions;
}

export function isTextLogChannel(channel: DiscordChannel): boolean {
  return channel.type === 0 || channel.type === 5;
}
