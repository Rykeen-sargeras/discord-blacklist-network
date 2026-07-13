import { Router } from 'express';
import { prisma, type Prisma } from '@blacklist/database';
import {
  appealCreateSchema,
  appealDecisionSchema,
  appealSearchSchema,
  type AppealCreateInput,
  type AppealDecisionInput,
} from '@blacklist/shared';
import { writeAudit } from '../lib/audit.js';
import { verifyCaptcha } from '../lib/captcha.js';
import { asyncHandler, HttpError } from '../lib/http.js';
import { requestIpHash } from '../lib/hash.js';
import { requireCapability } from '../middleware/auth.js';
import { parseQuery, validateBody } from '../middleware/validate.js';

interface AppealQuery {
  page: number;
  pageSize: number;
  status?: 'NONE' | 'PENDING' | 'ACCEPTED' | 'DENIED' | 'NEEDS_MORE_INFO';
  userId?: string;
}

export const appealsRouter = Router();

appealsRouter.post('/public', validateBody(appealCreateSchema), asyncHandler(async (request, response) => {
  const input = request.body as AppealCreateInput;
  const captchaOk = await verifyCaptcha(input.captchaToken, request.ip);
  if (!captchaOk) throw new HttpError(400, 'CAPTCHA_FAILED', 'CAPTCHA verification failed.');

  const entry = await prisma.blacklistEntry.findFirst({
    where: { userId: input.userId, status: 'ACTIVE' },
    orderBy: { createdAt: 'desc' },
  });
  const existingPending = await prisma.appeal.findFirst({
    where: { userId: input.userId, status: { in: ['PENDING', 'NEEDS_MORE_INFO'] } },
  });
  if (existingPending) throw new HttpError(409, 'APPEAL_ALREADY_PENDING', 'An appeal is already pending for this user ID.');

  const appeal = await prisma.$transaction(async (transaction) => {
    const created = await transaction.appeal.create({
      data: {
        entryId: entry?.id,
        userId: input.userId,
        contact: input.contact,
        explanation: input.explanation,
        ipHash: requestIpHash(request),
      },
    });
    if (entry) {
      await transaction.blacklistEntry.update({
        where: { id: entry.id },
        data: { appealStatus: 'PENDING' },
      });
      await transaction.blacklistRevision.create({
        data: {
          entryId: entry.id,
          action: 'APPEAL_STATUS_CHANGED',
          changedById: input.userId,
          note: 'Public appeal submitted',
          after: { appealStatus: 'PENDING' },
        },
      });
    }
    return created;
  });
  await writeAudit(request, {
    category: 'APPEAL', action: 'appeal.submitted', targetType: 'appeal', targetId: appeal.id,
    metadata: { userId: input.userId, matchedEntry: Boolean(entry) },
  });
  response.status(201).json({ appeal: { id: appeal.id, status: appeal.status, createdAt: appeal.createdAt } });
}));

appealsRouter.get('/', requireCapability('appeals:read'), asyncHandler(async (request, response) => {
  const query = parseQuery<AppealQuery>(appealSearchSchema, request.query);
  const where: Prisma.AppealWhereInput = {
    ...(query.status ? { status: query.status } : {}),
    ...(query.userId ? { userId: query.userId } : {}),
  };
  const [items, total] = await Promise.all([
    prisma.appeal.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      include: { entry: { select: { caseNumber: true, reason: true, status: true } } },
    }),
    prisma.appeal.count({ where }),
  ]);
  response.json({ items, page: query.page, pageSize: query.pageSize, total, totalPages: Math.ceil(total / query.pageSize) });
}));

appealsRouter.get('/:appealId', requireCapability('appeals:read'), asyncHandler(async (request, response) => {
  const appeal = await prisma.appeal.findUnique({
    where: { id: request.params.appealId },
    include: { entry: true },
  });
  if (!appeal) throw new HttpError(404, 'APPEAL_NOT_FOUND', 'Appeal not found.');
  response.json({ appeal });
}));

appealsRouter.patch('/:appealId', requireCapability('appeals:decide'), validateBody(appealDecisionSchema), asyncHandler(async (request, response) => {
  const actor = response.locals.actor as { id: string };
  const input = request.body as AppealDecisionInput;
  const existing = await prisma.appeal.findUnique({ where: { id: request.params.appealId }, include: { entry: true } });
  if (!existing) throw new HttpError(404, 'APPEAL_NOT_FOUND', 'Appeal not found.');
  if (input.removeFromBlacklist && input.status !== 'ACCEPTED') {
    throw new HttpError(400, 'INVALID_APPEAL_DECISION', 'Only an accepted appeal can remove a blacklist entry.');
  }
  if (input.removeFromBlacklist && !input.removalReason) {
    throw new HttpError(400, 'REMOVAL_REASON_REQUIRED', 'Provide a reason for removing the blacklist entry.');
  }

  const appeal = await prisma.$transaction(async (transaction) => {
    const updated = await transaction.appeal.update({
      where: { id: existing.id },
      data: {
        status: input.status,
        internalNotes: input.internalNotes,
        handledById: actor.id,
        handledAt: new Date(),
      },
    });
    if (existing.entry) {
      await transaction.blacklistEntry.update({
        where: { id: existing.entry.id },
        data: {
          appealStatus: input.status,
          ...(input.removeFromBlacklist ? {
            status: 'REMOVED',
            removalReason: input.removalReason,
            removedById: actor.id,
            removedAt: new Date(),
          } : {}),
        },
      });
      await transaction.blacklistRevision.create({
        data: {
          entryId: existing.entry.id,
          action: input.removeFromBlacklist ? 'REMOVED_AFTER_APPEAL' : 'APPEAL_STATUS_CHANGED',
          changedById: actor.id,
          note: input.removalReason ?? input.internalNotes,
          after: { appealStatus: input.status, removed: input.removeFromBlacklist },
        },
      });
    }
    return updated;
  });

  await writeAudit(request, {
    category: 'APPEAL', action: 'appeal.decided', targetType: 'appeal', targetId: appeal.id,
    metadata: { status: input.status, removeFromBlacklist: input.removeFromBlacklist },
  });
  response.json({ appeal });
}));
