import { useEffect, useRef } from 'react';

export type CaptchaProvider = 'turnstile' | 'hcaptcha' | 'none';

interface CaptchaApi {
  render(container: HTMLElement, options: Record<string, unknown>): string | number;
  remove?(widgetId: string | number): void;
}

declare global {
  interface Window {
    turnstile?: CaptchaApi;
    hcaptcha?: CaptchaApi;
  }
}

const scriptPromises = new Map<string, Promise<void>>();

function loadScript(src: string, globalName: 'turnstile' | 'hcaptcha'): Promise<void> {
  if (window[globalName]) return Promise.resolve();
  const cached = scriptPromises.get(src);
  if (cached) return cached;

  const promise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('CAPTCHA failed to load.')), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.defer = true;
    script.addEventListener('load', () => resolve(), { once: true });
    script.addEventListener('error', () => reject(new Error('CAPTCHA failed to load.')), { once: true });
    document.head.appendChild(script);
  });
  scriptPromises.set(src, promise);
  return promise;
}

export function CaptchaWidget({
  provider,
  siteKey,
  onToken,
}: {
  provider: CaptchaProvider;
  siteKey: string;
  onToken: (token: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (provider === 'none' || !siteKey || !containerRef.current) return;
    let cancelled = false;
    let widgetId: string | number | undefined;
    const src = provider === 'turnstile'
      ? 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
      : 'https://js.hcaptcha.com/1/api.js?render=explicit';

    void loadScript(src, provider).then(() => {
      if (cancelled || !containerRef.current) return;
      const api = window[provider];
      if (!api) throw new Error('CAPTCHA API was unavailable after loading.');
      widgetId = api.render(containerRef.current, {
        sitekey: siteKey,
        theme: 'dark',
        callback: (token: string) => onToken(token),
        'expired-callback': () => onToken(''),
        'error-callback': () => onToken(''),
      });
    }).catch(() => onToken(''));

    return () => {
      cancelled = true;
      const api = window[provider];
      if (widgetId !== undefined) api?.remove?.(widgetId);
      onToken('');
    };
  }, [provider, siteKey, onToken]);

  if (provider === 'none') return null;
  if (!siteKey) return <div className="alert error">CAPTCHA is enabled, but its public site key is missing.</div>;
  return <div className="captcha-container" ref={containerRef} />;
}
