import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import { Pool } from 'pg';
import rateLimit from 'express-rate-limit';
import pinoHttp from 'pino-http';
import { env, isProduction, SESSION_COOKIE_NAME } from '@blacklist/config';
import { logger } from './lib/logger.js';
import { csrfProtection } from './middleware/csrf.js';
import { errorHandler, notFound } from './middleware/error.js';
import { appealsRouter } from './routes/appeals.js';
import { auditRouter } from './routes/audit.js';
import { authRouter } from './routes/auth.js';
import { blacklistRouter } from './routes/blacklist.js';
import { enforcementRouter } from './routes/enforcement.js';
import { guildsRouter } from './routes/guilds.js';
import { moderatorsRouter } from './routes/moderators.js';
import { securityRouter } from './routes/security.js';
import { statsRouter } from './routes/stats.js';

export function createApp() {
  const app = express();
  if (env.TRUST_PROXY || isProduction) app.set('trust proxy', 1);

  app.use(pinoHttp({ logger }));
  app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
  }));
  app.use(cors({ origin: env.DASHBOARD_URL, credentials: true, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'] }));
  app.use(express.json({ limit: '256kb' }));

  const PgStore = connectPgSimple(session);
  const pool = new Pool({ connectionString: env.DATABASE_URL, max: 10 });
  app.use(session({
    name: SESSION_COOKIE_NAME,
    store: new PgStore({ pool, tableName: 'session', createTableIfMissing: false }),
    secret: env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    proxy: isProduction,
    cookie: {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'none' : 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    },
  }));

  const generalLimiter = rateLimit({ windowMs: 60_000, limit: 180, standardHeaders: 'draft-7', legacyHeaders: false });
  const authLimiter = rateLimit({ windowMs: 10 * 60_000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false });
  const appealLimiter = rateLimit({ windowMs: 60 * 60_000, limit: 5, standardHeaders: 'draft-7', legacyHeaders: false });
  app.use('/api', generalLimiter);
  app.use('/api/auth', authLimiter);
  app.use('/api/appeals/public', appealLimiter);

  app.get('/health', (_request, response) => response.json({ ok: true, service: 'api' }));
  app.use('/api/security', securityRouter);
  app.use(csrfProtection);
  app.use('/api/auth', authRouter);
  app.use('/api/stats', statsRouter);
  app.use('/api/guilds', guildsRouter);
  app.use('/api/blacklist', blacklistRouter);
  app.use('/api/enforcement', enforcementRouter);
  app.use('/api/moderators', moderatorsRouter);
  app.use('/api/appeals', appealsRouter);
  app.use('/api/audit', auditRouter);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
