import 'express-session';

declare module 'express-session' {
  interface SessionData {
    oauthState?: string;
    csrfToken?: string;
    discord?: {
      id: string;
      username: string;
      globalName: string | null;
      avatar: string | null;
      accessToken: string;
      refreshToken: string;
      tokenExpiresAt: number;
    };
  }
}
