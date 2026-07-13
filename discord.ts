import pino from 'pino';
import { env } from '@blacklist/config';

export const logger = pino({
  level: env.LOG_LEVEL,
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'accessToken',
      'refreshToken',
      'DISCORD_TOKEN',
      'DISCORD_CLIENT_SECRET',
      'SESSION_SECRET',
    ],
    censor: '[REDACTED]',
  },
});
