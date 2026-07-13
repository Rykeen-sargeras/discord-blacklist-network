import pino from 'pino';
import { env } from '@blacklist/config';

export const logger = pino({
  level: env.LOG_LEVEL,
  redact: { paths: ['token', 'DISCORD_TOKEN', 'connection.password'], censor: '[REDACTED]' },
});
