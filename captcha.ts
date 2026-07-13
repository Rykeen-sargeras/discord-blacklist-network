import type { Request } from 'express';
import type { AuditCategory, Prisma } from '@blacklist/database';
import { prisma } from '@blacklist/database';
import { requestIpHash, requestUserAgentHash } from './hash.js';
import { logger } from './logger.js';

export async function writeAudit(
  request: Request,
  input: {
    category: AuditCategory;
    action: string;
    targetType?: string;
    targetId?: string;
    guildId?: string;
    metadata?: unknown;
  },
): Promise<void> {
  try {
    const user = request.session.discord;
    await prisma.auditLog.create({
      data: {
        category: input.category,
        action: input.action,
        actorId: user?.id,
        actorTag: user?.username,
        targetType: input.targetType,
        targetId: input.targetId,
        guildId: input.guildId,
        ipHash: requestIpHash(request),
        userAgentHash: requestUserAgentHash(request),
        sessionId: request.sessionID,
        metadata: input.metadata === undefined ? undefined : JSON.parse(JSON.stringify(input.metadata)) as Prisma.InputJsonValue,
      },
    });
  } catch (error) {
    logger.error({ error, action: input.action }, 'Failed to write audit event');
  }
}
