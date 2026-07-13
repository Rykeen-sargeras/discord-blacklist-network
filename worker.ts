import { describe, expect, it } from 'vitest';
import { makeDiscordAuthorizeUrl } from '../src/lib/discord.js';

describe('Discord OAuth authorization URL', () => {
  it('requests only identify and guilds for dashboard login', () => {
    const url = new URL(makeDiscordAuthorizeUrl('test-state'));
    expect(url.origin).toBe('https://discord.com');
    expect(url.pathname).toBe('/oauth2/authorize');
    expect(url.searchParams.get('scope')?.split(' ').sort()).toEqual(['guilds', 'identify']);
    expect(url.searchParams.get('state')).toBe('test-state');
    expect(url.searchParams.get('response_type')).toBe('code');
    expect(url.searchParams.has('permissions')).toBe(false);
  });
});
