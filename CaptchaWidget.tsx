import {
  DiscordAPIError,
  PermissionFlagsBits,
  type Guild,
  type GuildMember,
} from 'discord.js';
import { env } from '@blacklist/config';
import {
  PG_UNIQUE_VIOLATION,
  Prisma,
  prisma,
  type BlacklistEntry,
  type EnforcementAction,
  type EnforcementTrigger,
  type GuildConfig,
} from '@blacklist/database';
import { escapeDiscordMentions } from '@blacklist/shared';
import { buildEnforcementEmbed } from './embeds.js';
import { sendGuildEmbed } from './guild-logging.js';
import { decideEnforcement } from './decision.js';
import { logger } from './logger.js';

interface EnforcementContext {
  entry: BlacklistEntry;
  config: GuildConfig;
  guild: Guild;
  trigger: EnforcementTrigger;
  moderatorId?: string;
  attemptKey: string;
  member?: GuildMember;
}

async function existingLog(dedupeKey: string) {
  return prisma.enforcementLog.findUnique({ where: { dedupeKey } });
}

async function recordResult(input: {
  context: EnforcementContext;
  action: EnforcementAction;
  success: boolean;
  dryRun: boolean;
  errorCode?: string;
  errorMessage?: string;
  metadata?: Prisma.InputJsonValue;
}) {
  const { context } = input;
  try {
    const log = await prisma.$transaction(async (transaction) => {
      const created = await transaction.enforcementLog.create({
        data: {
          entryId: context.entry.id,
          guildId: context.guild.id,
          userId: context.entry.userId,
          action: input.action,
          trigger: context.trigger,
          success: input.success,
          dryRun: input.dryRun,
          errorCode: input.errorCode,
          errorMessage: input.errorMessage,
          moderatorId: context.moderatorId,
          dedupeKey: context.attemptKey,
          metadata: input.metadata,
        },
      });
      await transaction.blacklistEntry.update({
        where: { id: context.entry.id },
        data: {
          lastEnforcedAt: new Date(),
          ...(input.action === 'BAN_SUCCESS' ? { successfulBans: { increment: 1 } } : {}),
          ...(input.action === 'BAN_FAILED' ? { failedBans: { increment: 1 } } : {}),
        },
      });
      return created;
    });
    return log;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === PG_UNIQUE_VIOLATION) {
      return existingLog(context.attemptKey);
    }
    throw error;
  }
}

function discordErrorDetails(error: unknown): { code?: string; message: string; permanent: boolean } {
  if (error instanceof DiscordAPIError) {
    const code = String(error.code);
    const permanentCodes = new Set(['50013', '50001', '10007', '10013', '10026']);
    return { code, message: error.message, permanent: permanentCodes.has(code) || error.status === 403 || error.status === 404 };
  }
  if (error instanceof Error) return { message: error.message, permanent: false };
  return { message: 'Unknown Discord error', permanent: false };
}

async function getMember(guild: Guild, userId: string, provided?: GuildMember): Promise<GuildMember | null> {
  if (provided) return provided;
  try {
    return await guild.members.fetch(userId);
  } catch (error) {
    const details = discordErrorDetails(error);
    if (details.code === '10007' || details.code === '10013' || (error instanceof DiscordAPIError && error.status === 404)) return null;
    throw error;
  }
}

export async function enforceUser(context: EnforcementContext): Promise<void> {
  if (await existingLog(context.attemptKey)) return;
  if (context.entry.status !== 'ACTIVE') return;
  if (context.entry.expiresAt && context.entry.expiresAt <= new Date()) return;
  if (!context.config.active || !context.config.enforcementEnabled) return;

  const member = await getMember(context.guild, context.entry.userId, context.member);
  if (!member) {
    await recordResult({
      context,
      action: 'NOT_IN_GUILD',
      success: true,
      dryRun: false,
      metadata: { reason: 'User was not a current guild member.' },
    });
    return;
  }

  const botMember = context.guild.members.me ?? await context.guild.members.fetchMe();
  const targetIsGuildOwner = member.id === context.guild.ownerId;
  const targetAboveOrEqualToBot = !targetIsGuildOwner && member.roles.highest.comparePositionTo(botMember.roles.highest) >= 0;
  const targetHasProtectedRole = member.roles.cache.some((role) => context.config.protectedRoleIds.includes(role.id));
  const botHasBanPermission = botMember.permissions.has(PermissionFlagsBits.BanMembers);
  const decision = decideEnforcement({
    globalDryRun: env.GLOBAL_DRY_RUN,
    guildDryRun: context.config.dryRun,
    reviewOnly: context.config.reviewOnly,
    autoBanEnabled: context.config.autoBanEnabled,
    targetIsGuildOwner,
    botHasBanPermission,
    targetAboveOrEqualToBot,
    targetHasProtectedRole,
  });

  if (!decision.shouldBan) {
    await recordResult({
      context,
      action: decision.action,
      success: decision.action !== 'MISSING_PERMISSION' && decision.action !== 'SKIPPED_ROLE_HIERARCHY',
      dryRun: decision.action === 'DRY_RUN',
      errorCode: decision.action === 'MISSING_PERMISSION' ? '50013' : undefined,
      errorMessage: decision.reason,
      metadata: { protectedRoles: member.roles.cache.filter((role) => context.config.protectedRoleIds.includes(role.id)).map((role) => role.id) },
    });
    await sendGuildEmbed(context.guild, context.config, buildEnforcementEmbed({
      entry: context.entry,
      guild: context.guild,
      userId: member.id,
      action: decision.action,
      trigger: context.trigger,
      decisionReason: decision.reason,
    }));
    return;
  }

  try {
    const auditReason = escapeDiscordMentions(
      `Shared blacklist ${context.entry.caseNumber}: ${context.entry.reason}`,
    ).slice(0, 500);
    await context.guild.members.ban(member.id, { reason: auditReason, deleteMessageSeconds: 0 });
    await recordResult({
      context,
      action: 'BAN_SUCCESS',
      success: true,
      dryRun: false,
      metadata: { username: member.user.username },
    });
    await sendGuildEmbed(context.guild, context.config, buildEnforcementEmbed({
      entry: context.entry,
      guild: context.guild,
      userId: member.id,
      action: 'BAN_SUCCESS',
      trigger: context.trigger,
      decisionReason: 'The user was automatically banned.',
    }));
  } catch (error) {
    const details = discordErrorDetails(error);
    if (!details.permanent) throw error;
    await recordResult({
      context,
      action: 'BAN_FAILED',
      success: false,
      dryRun: false,
      errorCode: details.code,
      errorMessage: details.message,
    });
    await sendGuildEmbed(context.guild, context.config, buildEnforcementEmbed({
      entry: context.entry,
      guild: context.guild,
      userId: member.id,
      action: 'BAN_FAILED',
      trigger: context.trigger,
      decisionReason: 'Discord rejected the ban request.',
      errorMessage: details.message,
    }));
    logger.warn({ guildId: context.guild.id, userId: member.id, ...details }, 'Permanent enforcement failure');
  }
}
