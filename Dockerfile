import { Router } from 'express';
import { env } from '@blacklist/config';
import { prisma } from '@blacklist/database';
import {
  moderatorSuspendSchema,
  moderatorUpsertSchema,
  type ModeratorUpsertInput,
} from '@blacklist/shared';
import { writeAudit } from '../lib/audit.js';
import { discordAvatarUrl, getDiscordUser } from '../lib/discord.js';
import { asyncHandler, HttpError } from '../lib/http.js';
import { requireCapability, requireOwner } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

export const moderatorsRouter = Router();

moderatorsRouter.get('/', requireCapability('moderators:read'), asyncHandler(async (_request, response) => {
  const items = await prisma.moderator.findMany({ orderBy: [{ role: 'asc' }, { createdAt: 'asc' }] });
  response.json({ items });
}));

moderatorsRouter.post('/', requireOwner, validateBody(moderatorUpsertSchema), asyncHandler(async (request, response) => {
  const actor = response.locals.actor as { id: string };
  const input = request.body as ModeratorUpsertInput;
  if (input.discordId === env.BOT_OWNER_ID) throw new HttpError(400, 'OWNER_IMMUTABLE', 'The owner role is controlled by BOT_OWNER_ID.');
  const user = await getDiscordUser(input.discordId);
  const moderator = await prisma.moderator.upsert({
    where: { discordId: input.discordId },
    create: {
      discordId: input.discordId,
      username: user?.username,
      avatarUrl: user ? discordAvatarUrl(user) : null,
      role: input.role,
      suspended: false,
      addedById: actor.id,
    },
    update: {
      username: user?.username,
      avatarUrl: user ? discordAvatarUrl(user) : undefined,
      role: input.role,
      suspended: false,
      suspendedAt: null,
    },
  });
  await writeAudit(request, {
    category: 'MODERATOR', action: 'moderator.upserted', targetType: 'moderator', targetId: moderator.discordId,
    metadata: { role: moderator.role },
  });
  response.status(201).json({ moderator });
}));

moderatorsRouter.patch('/:discordId/suspension', requireOwner, validateBody(moderatorSuspendSchema), asyncHandler(async (request, response) => {
  if (request.params.discordId === env.BOT_OWNER_ID) throw new HttpError(400, 'OWNER_IMMUTABLE', 'The bot owner cannot be suspended.');
  const input = request.body as { suspended: boolean; reason?: string };
  const moderator = await prisma.moderator.update({
    where: { discordId: request.params.discordId },
    data: { suspended: input.suspended, suspendedAt: input.suspended ? new Date() : null },
  }).catch(() => null);
  if (!moderator) throw new HttpError(404, 'MODERATOR_NOT_FOUND', 'Moderator not found.');
  await writeAudit(request, {
    category: 'MODERATOR', action: input.suspended ? 'moderator.suspended' : 'moderator.unsuspended',
    targetType: 'moderator', targetId: moderator.discordId, metadata: { reason: input.reason ?? null },
  });
  response.json({ moderator });
}));

moderatorsRouter.delete('/:discordId', requireOwner, asyncHandler(async (request, response) => {
  if (request.params.discordId === env.BOT_OWNER_ID) throw new HttpError(400, 'OWNER_IMMUTABLE', 'The bot owner cannot be removed.');
  const result = await prisma.moderator.deleteMany({ where: { discordId: request.params.discordId } });
  if (result.count === 0) throw new HttpError(404, 'MODERATOR_NOT_FOUND', 'Moderator not found.');
  await writeAudit(request, {
    category: 'MODERATOR', action: 'moderator.removed', targetType: 'moderator', targetId: request.params.discordId,
  });
  response.status(204).end();
}));
