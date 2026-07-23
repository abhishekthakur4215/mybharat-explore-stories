import Cookies from 'js-cookie';

/**
 * Shared auth token reader for admin/moderation API clients.
 * Priority: explicit arg → browser cookie `token` → optional env fallback.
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

/** Headers used by Success Stories microservices (Bearer + raw `token`). */
export function authHeadersFromToken(token: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token}`,
    token,
  };
}
