/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL?: string;
  readonly VITE_CAPTCHA_PROVIDER?: 'turnstile' | 'hcaptcha' | 'none';
  readonly VITE_CAPTCHA_SITE_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

interface Window {
  __APP_CONFIG__?: {
    API_URL?: string;
    CAPTCHA_PROVIDER?: 'turnstile' | 'hcaptcha' | 'none';
    CAPTCHA_SITE_KEY?: string;
  };
}
