import type { Request, RequestHandler } from 'express';
import { env } from '@blacklist/config';
import { prisma } from '@blacklist/database';
import {
  resolveCapabilities,
  type Capability,
  type ModeratorRoleName,
  type SessionUser,
} from '@blacklist/shared';
import { HttpError, asyncHandler } from '../lib/http.js';
import { discordAvatarUrl } from '../lib/discord.js';

export async function resolveSessionUser(request: Request): Promise<SessionUser> {
  const discord = request.session.discord;
  if (!discord) throw new HttpError(401, 'AUTH_REQUIRED', 'Please sign in with Discord.');

  const moderator = await prisma.moderator.findUnique({ where: { discordId: discord.id } });
  const isBotOwner = discord.id === env.BOT_OWNER_ID;
  const role = isBotOwner ? 'OWNER' : (moderator?.role as ModeratorRoleName | undefined) ?? null;
  const suspended = isBotOwner ? false : moderator?.suspended ?? false;

  return {
    id: discord.id,
    username: discord.username,
    globalName: discord.globalName,
    avatarUrl: discordAvatarUrl({ id: discord.id, avatar: discord.avatar }),
    isBotOwner,
    role,
    suspended,
    capabilities: resolveCapabilities({ isBotOwner, role, suspended }),
  };
}

export const requireAuth: RequestHandler = (request, _response, next) => {
  if (!request.session.discord) return next(new HttpError(401, 'AUTH_REQUIRED', 'Please sign in with Discord.'));
  next();
};

export function requireCapability(capability: Capability): RequestHandler {
  return asyncHandler(async (request, response, next) => {
    const actor = await resolveSessionUser(request);
    if (!actor.capabilities.includes(capability)) {
      throw new HttpError(403, 'FORBIDDEN', 'You do not have permission to perform this action.');
    }
    response.locals.actor = actor;
    next();
  });
}

export const requireOwner = asyncHandler(async (request, response, next) => {
  const actor = await resolveSessionUser(request);
  if (!actor.isBotOwner) throw new HttpError(403, 'OWNER_REQUIRED', 'Only the bot owner can do that.');
  response.locals.actor = actor;
  next();
});
