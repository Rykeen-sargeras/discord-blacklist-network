import { Router, type Request } from 'express';
import { env } from '@blacklist/config';
import { prisma } from '@blacklist/database';
import {
  exchangeDiscordCode,
  getOAuthUser,
  makeDiscordAuthorizeUrl,
  makeOAuthState,
} from '../lib/discord.js';
import { asyncHandler, HttpError } from '../lib/http.js';
import { writeAudit } from '../lib/audit.js';
import { resolveSessionUser } from '../middleware/auth.js';

export const authRouter = Router();

function regenerateSession(request: Request): Promise<void> {
  return new Promise((resolve, reject) => request.session.regenerate((error) => error ? reject(error) : resolve()));
}

function destroySession(request: Request): Promise<void> {
  return new Promise((resolve, reject) => request.session.destroy((error) => error ? reject(error) : resolve()));
}

authRouter.get('/login', (request, response) => {
  const state = makeOAuthState();
  request.session.oauthState = state;
  response.redirect(makeDiscordAuthorizeUrl(state));
});

authRouter.get('/callback', asyncHandler(async (request, response) => {
  const code = typeof request.query.code === 'string' ? request.query.code : null;
  const state = typeof request.query.state === 'string' ? request.query.state : null;
  if (!code || !state || state !== request.session.oauthState) {
    throw new HttpError(400, 'OAUTH_STATE_INVALID', 'Discord login state was invalid or expired.');
  }

  const token = await exchangeDiscordCode(code);
  const user = await getOAuthUser(token.access_token);
  await regenerateSession(request);
  request.session.discord = {
    id: user.id,
    username: user.username,
    globalName: user.global_name,
    avatar: user.avatar,
    accessToken: token.access_token,
    refreshToken: token.refresh_token,
    tokenExpiresAt: Date.now() + token.expires_in * 1000,
  };

  if (user.id === env.BOT_OWNER_ID) {
    await prisma.moderator.upsert({
      where: { discordId: user.id },
      create: {
        discordId: user.id,
        username: user.username,
        role: 'OWNER',
        suspended: false,
        lastLoginAt: new Date(),
      },
      update: {
        username: user.username,
        role: 'OWNER',
        suspended: false,
        lastLoginAt: new Date(),
      },
    });
  } else {
    await prisma.moderator.updateMany({
      where: { discordId: user.id },
      data: { username: user.username, lastLoginAt: new Date() },
    });
  }

  await writeAudit(request, { category: 'AUTH', action: 'auth.login', targetType: 'user', targetId: user.id });
  response.redirect(`${env.DASHBOARD_URL}/`);
}));

authRouter.post('/logout', asyncHandler(async (request, response) => {
  await writeAudit(request, {
    category: 'AUTH',
    action: 'auth.logout',
    targetType: 'user',
    targetId: request.session.discord?.id,
  });
  await destroySession(request);
  response.clearCookie('bln.sid');
  response.status(204).end();
}));

authRouter.get('/me', asyncHandler(async (request, response) => {
  response.json({ user: await resolveSessionUser(request) });
}));
