import { describe, expect, it } from 'vitest';
import { decideEnforcement } from '../src/decision.js';

const base = {
  globalDryRun: false,
  guildDryRun: false,
  reviewOnly: false,
  autoBanEnabled: true,
  targetIsGuildOwner: false,
  botHasBanPermission: true,
  targetAboveOrEqualToBot: false,
  targetHasProtectedRole: false,
};

describe('decideEnforcement', () => {
  it('allows a normal automatic ban', () => expect(decideEnforcement(base).shouldBan).toBe(true));
  it('honors global dry-run', () => expect(decideEnforcement({ ...base, globalDryRun: true }).action).toBe('DRY_RUN'));
  it('never bans a guild owner', () => expect(decideEnforcement({ ...base, targetIsGuildOwner: true }).action).toBe('SKIPPED_GUILD_OWNER'));
  it('protects configured roles', () => expect(decideEnforcement({ ...base, targetHasProtectedRole: true }).action).toBe('PROTECTED_ROLE_REVIEW'));
  it('blocks hierarchy violations', () => expect(decideEnforcement({ ...base, targetAboveOrEqualToBot: true }).action).toBe('SKIPPED_ROLE_HIERARCHY'));
});
