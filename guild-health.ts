import crypto from 'node:crypto';
import type { Request } from 'express';
import { env } from '@blacklist/config';

function hash(value: string): string {
  return crypto.createHmac('sha256', env.IP_HASH_SALT).update(value).digest('hex');
}

export function requestIpHash(request: Request): string | null {
  return request.ip ? hash(request.ip) : null;
}

export function requestUserAgentHash(request: Request): string | null {
  const userAgent = request.get('user-agent');
  return userAgent ? hash(userAgent) : null;
}
