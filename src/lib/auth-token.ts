import Cookies from 'js-cookie';

/**
 * Shared auth token reader for admin/moderation API clients.
 * Priority: explicit arg → browser cookie `token` → optional dev-only env fallback.
 */
export function readAuthToken(
  explicit?: string,
  envFallback = '',
): string {
  const fromArg = explicit?.trim() || '';
  if (fromArg) return fromArg;

  if (typeof window !== 'undefined') {
    const fromCookie = Cookies.get('token')?.trim() || '';
    if (fromCookie) return fromCookie;
  }

  return envFallback.trim();
}

/** Server-only token for localhost / CI — never used in production client bundles. */
export function readDevOnlyEnvToken(
  name: 'WP_API_TOKEN' | 'FEATURED_API_TOKEN',
): string {
  if (process.env.NODE_ENV === 'production') return '';
  if (name === 'WP_API_TOKEN') {
    return process.env.NEXT_PUBLIC_WP_API_TOKEN?.trim() ?? '';
  }
  return process.env.NEXT_PUBLIC_FEATURED_API_TOKEN?.trim() ?? '';
}

/** Headers used by Success Stories microservices (Bearer + raw `token`). */
export function authHeadersFromToken(token: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token}`,
    token,
  };
}

/**
 * WordPress podcast plugin (`wp-beta` / mybpm) auth.
 * Send only the raw `token` header — `Authorization: Bearer` triggers
 * jwt-auth "Signature verification failed" for portal JWTs.
 */
export function podcastAuthHeadersFromToken(
  token: string,
): Record<string, string> {
  return { token };
}
