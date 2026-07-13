import { env } from '@blacklist/config';

export async function verifyCaptcha(token: string, remoteIp?: string): Promise<boolean> {
  if (env.CAPTCHA_PROVIDER === 'none') return true;
  if (!token || !env.CAPTCHA_SECRET_KEY) return false;
  const endpoint = env.CAPTCHA_PROVIDER === 'turnstile'
    ? 'https://challenges.cloudflare.com/turnstile/v0/siteverify'
    : 'https://hcaptcha.com/siteverify';
  const body = new URLSearchParams({ secret: env.CAPTCHA_SECRET_KEY, response: token });
  if (remoteIp) body.set('remoteip', remoteIp);
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!response.ok) return false;
  const data = await response.json() as { success?: boolean };
  return data.success === true;
}
