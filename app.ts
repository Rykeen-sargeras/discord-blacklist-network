import { Router } from 'express';
import { prisma, type Prisma } from '@blacklist/database';
import { enforcementSearchSchema, formatCaseId, type EnforcementSearchInput } from '@blacklist/shared';
import { asyncHandler } from '../lib/http.js';
import { requireCapability } from '../middleware/auth.js';
import { parseQuery } from '../middleware/validate.js';

export const enforcementRouter = Router();
enforcementRouter.get('/', requireCapability('enforcement:read'), asyncHandler(async (request, response) => {
  const query = parseQuery<EnforcementSearchInput>(enforcementSearchSchema, request.query);
  const where: Prisma.EnforcementLogWhereInput = {
    ...(query.userId ? { userId: query.userId } : {}),
    ...(query.guildId ? { guildId: query.guildId } : {}),
    ...(query.moderatorId ? { moderatorId: query.moderatorId } : {}),
    ...(query.entryId ? { entryId: query.entryId } : {}),
    ...(query.action ? { action: query.action } : {}),
    ...(query.trigger ? { trigger: query.trigger } : {}),
    ...(query.dryRun !== undefined ? { dryRun: query.dryRun } : {}),
    ...(query.success !== undefined ? { success: query.success } : {}),
    ...((query.from || query.to) ? {
      createdAt: { ...(query.from ? { gte: query.from } : {}), ...(query.to ? { lte: query.to } : {}) },
    } : {}),
  };
  const [items, total] = await Promise.all([
    prisma.enforcementLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      include: { entry: { select: { caseNumber: true } }, guild: { select: { name: true } } },
    }),
    prisma.enforcementLog.count({ where }),
  ]);
  response.json({
    items: items.map((item) => ({
      ...item,
      caseId: item.entry ? formatCaseId(item.entry.caseNumber) : null,
      guildName: item.guild.name,
    })),
    page: query.page,
    pageSize: query.pageSize,
    total,
    totalPages: Math.ceil(total / query.pageSize),
  });
}));
