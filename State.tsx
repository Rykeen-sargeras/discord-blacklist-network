import { EmbedBuilder, type Guild } from 'discord.js';
import type { BlacklistEntry, EnforcementAction, EnforcementTrigger } from '@blacklist/database';
import { env } from '@blacklist/config';
import { formatCaseId, safeEmbedText } from '@blacklist/shared';

const actionColors: Partial<Record<EnforcementAction, number>> = {
  BAN_SUCCESS: 0xed4245,
  BAN_FAILED: 0xed4245,
  DRY_RUN: 0xfee75c,
  REVIEW_ONLY: 0x5865f2,
  PROTECTED_ROLE_REVIEW: 0xeb459e,
  SKIPPED_GUILD_OWNER: 0x747f8d,
  SKIPPED_ROLE_HIERARCHY: 0x747f8d,
  MISSING_PERMISSION: 0xed4245,
  NOT_IN_GUILD: 0x57f287,
};

export function buildEnforcementEmbed(input: {
  entry: BlacklistEntry;
  guild: Guild;
  userId: string;
  action: EnforcementAction;
  trigger: EnforcementTrigger;
  decisionReason: string;
  errorMessage?: string;
}): EmbedBuilder {
  const { entry, guild, userId, action, trigger } = input;
  const caseId = formatCaseId(entry.caseNumber);
  const embed = new EmbedBuilder()
    .setTitle(`Blacklist Enforcement · ${action.replaceAll('_', ' ')}`)
    .setColor(actionColors[action] ?? 0x5865f2)
    .setTimestamp()
    .addFields(
      { name: 'User', value: `<@${userId}>`, inline: true },
      { name: 'Discord ID', value: userId, inline: true },
      { name: 'Case', value: `[${caseId}](${env.DASHBOARD_URL}/blacklist/${entry.id})`, inline: true },
      { name: 'Server', value: safeEmbedText(guild.name), inline: true },
      { name: 'Trigger', value: trigger.replaceAll('_', ' '), inline: true },
      { name: 'Result', value: action.replaceAll('_', ' '), inline: true },
      { name: 'Reason', value: safeEmbedText(entry.reason) },
      { name: 'Decision', value: safeEmbedText(input.decisionReason) },
      { name: 'Originally added by', value: safeEmbedText(entry.createdByTag ?? entry.createdById), inline: true },
    );
  if (entry.evidenceLink) embed.addFields({ name: 'Evidence', value: safeEmbedText(entry.evidenceLink) });
  if (input.errorMessage) embed.addFields({ name: 'Error', value: safeEmbedText(input.errorMessage) });
  return embed;
}

export function buildBlacklistChangeEmbed(input: {
  entry: BlacklistEntry;
  change: 'CREATED' | 'EDITED' | 'REMOVED' | 'EXPIRED';
  note?: string;
}): EmbedBuilder {
  const { entry, change } = input;
  return new EmbedBuilder()
    .setTitle(`Blacklist Entry ${change}`)
    .setColor(change === 'REMOVED' || change === 'EXPIRED' ? 0x57f287 : 0xed4245)
    .setTimestamp()
    .addFields(
      { name: 'User', value: `<@${entry.userId}>`, inline: true },
      { name: 'Discord ID', value: entry.userId, inline: true },
      { name: 'Case', value: `[${formatCaseId(entry.caseNumber)}](${env.DASHBOARD_URL}/blacklist/${entry.id})`, inline: true },
      { name: 'Reason', value: safeEmbedText(entry.reason) },
      ...(input.note ? [{ name: 'Note', value: safeEmbedText(input.note) }] : []),
    );
}
