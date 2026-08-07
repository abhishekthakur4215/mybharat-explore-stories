/**
 * Shared route-protection helpers (middleware + client gate).
 * Keep platform redirect logic in one place to match admin/moderation layouts.
 */

export function trimTrailingSlash(value: string): string {
  return value.replace(/\/$/, '');
}

export function isLocalOrUnsetBaseUrl(url: string): boolean {
  if (!url) return true;
  try {
    const host = new URL(url).hostname;
    return host === 'localhost' || host === '127.0.0.1';
  } catch {
    return true;
  }
}

/** Platform login/register path (same as blog Write a Blog flow). */
export const YUVA_REGISTER_PATH = '/yuva_register';

/**
 * Login/register URL from platform base (`NEXT_PUBLIC_BASE_URL`).
 * Prefer this over hardcoding the host.
 */
export function buildPlatformRegisterUrl(
  platformBaseUrl = process.env.NEXT_PUBLIC_BASE_URL ?? '',
): string {
  const base = trimTrailingSlash(platformBaseUrl);
  const path = YUVA_REGISTER_PATH;
  return base ? `${base}${path}` : path;
}

/** Client redirect to platform login/register when the user is not signed in. */
export function redirectToPlatformRegister(
  platformBaseUrl = process.env.NEXT_PUBLIC_BASE_URL ?? '',
): void {
  if (typeof window === 'undefined') return;
  window.location.assign(buildPlatformRegisterUrl(platformBaseUrl));
}

export function buildPlatformLogoutUrl(platformBaseUrl: string): string {
  const base = trimTrailingSlash(platformBaseUrl);
  if (!base || isLocalOrUnsetBaseUrl(base)) {
    return '';
  }
  return `${base}/users/check_user_logout`;
}

/** Protected app routes (route groups do not appear in the URL). */
export const PROTECTED_ROUTE_PREFIXES = [
  '/create-written-story',
  '/my-stories',
  '/upload-podcast',
  '/upload-media',
  '/upload-reel',
  '/pending-submissions',
  '/approved-submissions',
  '/featured-content',
  '/review-submission',
] as const;

export function isProtectedAppPath(pathname: string): boolean {
  const path = pathname.split('?')[0] ?? pathname;
  return PROTECTED_ROUTE_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`),
  );
}

/** Client redirect when a protected route rejects the session. */
export function redirectToProtectedRouteLogout(
  platformBaseUrl: string,
  localHomeUrl: string,
): void {
  if (typeof window === 'undefined') return;
  const logoutUrl = buildPlatformLogoutUrl(platformBaseUrl);
  window.location.assign(logoutUrl || localHomeUrl);
}
