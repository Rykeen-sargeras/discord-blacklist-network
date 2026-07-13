import { Router } from 'express';
import { env } from '@blacklist/config';
import { prisma } from '@blacklist/database';
import { formatCaseId } from '@blacklist/shared';
import { asyncHandler } from '../lib/http.js';
import { requireCapability } from '../middleware/auth.js';

export const statsRouter = Router();
statsRouter.get('/', requireCapability('stats:read'), asyncHandler(async (_request, response) => {
  const [participatingGuilds, activeBlacklistEntries, totalBansPerformed, failedEnforcements, guildsMissingPermissions, recent] = await Promise.all([
    prisma.guildConfig.count({ where: { active: true, enforcementEnabled: true } }),
    prisma.blacklistEntry.count({ where: { status: 'ACTIVE' } }),
    prisma.enforcementLog.count({ where: { action: 'BAN_SUCCESS' } }),
    prisma.enforcementLog.count({ where: { action: 'BAN_FAILED' } }),
    prisma.guildConfig.count({
      where: {
        active: true,
        enforcementEnabled: true,
        OR: [{ botHasBanPermission: false }, { botCanSendLogMessages: false }],
      },
    }),
    prisma.enforcementLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 15,
      include: { entry: { select: { caseNumber: true } }, guild: { select: { name: true } } },
    }),
  ]);

  response.json({
    participatingGuilds,
    activeBlacklistEntries,
    totalBansPerformed,
    failedEnforcements,
    guildsMissingPermissions,
    globalDryRun: env.GLOBAL_DRY_RUN,
    recentActivity: recent.map((item) => ({
      ...item,
      caseId: item.entry ? formatCaseId(item.entry.caseNumber) : null,
      guildName: item.guild.name,
    })),
  });
}));
