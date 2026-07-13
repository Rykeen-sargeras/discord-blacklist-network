import crypto from 'node:crypto';
import type { RequestHandler } from 'express';
import { CSRF_HEADER_NAME } from '@blacklist/config';
import { HttpError } from '../lib/http.js';

export function getOrCreateCsrfToken(session: { csrfToken?: string }): string {
  const token = session.csrfToken ?? crypto.randomBytes(32).toString('base64url');
  session.csrfToken = token;
  return token;
}

function equalTokens(actual: string, expected: string): boolean {
  const a = Buffer.from(actual);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export const csrfProtection: RequestHandler = (request, _response, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return next();
  const expected = request.session.csrfToken;
  const actual = request.get(CSRF_HEADER_NAME);
  if (!expected || !actual || !equalTokens(actual, expected)) {
    return next(new HttpError(403, 'CSRF_INVALID', 'Your security token is missing or expired. Refresh and try again.'));
  }
  next();
};
