import { Router } from 'express';
import { prisma, type AuditCategory, type Prisma } from '@blacklist/database';
import { auditSearchSchema } from '@blacklist/shared';
import { asyncHandler } from '../lib/http.js';
import { requireCapability } from '../middleware/auth.js';
import { parseQuery } from '../middleware/validate.js';

interface AuditQuery {
  page: number;
  pageSize: number;
  actorId?: string;
  category?: AuditCategory;
  guildId?: string;
  from?: Date;
  to?: Date;
}

export const auditRouter = Router();
auditRouter.get('/', requireCapability('audit:read'), asyncHandler(async (request, response) => {
  const query = parseQuery<AuditQuery>(auditSearchSchema, request.query);
  const where: Prisma.AuditLogWhereInput = {
    ...(query.actorId ? { actorId: query.actorId } : {}),
    ...(query.guildId ? { guildId: query.guildId } : {}),
    ...(query.category ? { category: query.category } : {}),
    ...((query.from || query.to) ? {
      createdAt: { ...(query.from ? { gte: query.from } : {}), ...(query.to ? { lte: query.to } : {}) },
    } : {}),
  };
  const [items, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.auditLog.count({ where }),
  ]);
  response.json({ items, page: query.page, pageSize: query.pageSize, total, totalPages: Math.ceil(total / query.pageSize) });
}));
