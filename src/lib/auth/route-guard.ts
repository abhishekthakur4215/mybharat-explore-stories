/**
 * Shared route-protection helpers (middleware + client gate).
 * Keep platform redirect logic in one place to match admin/moderation layouts.
 */

import { resolvePlatformBaseUrl } from '@/lib/env';
import { openPortalLoginWithReturn } from '@/utils/rememberLoginReturnUrl';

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

/** Resolved platform origin (NEXT_PUBLIC_BASE_URL → NEXT_PUBLIC_YUVA_BASE_URL). */
export function getPlatformBaseUrl(): string {
  return resolvePlatformBaseUrl();
}

/** Platform login/register path (same as blog Write a Blog flow). */
export const YUVA_REGISTER_PATH = '/yuva_register';

/**
 * Login/register URL from platform base.
 * Defaults to resolvePlatformBaseUrl() (`.env.example`: NEXT_PUBLIC_YUVA_BASE_URL).
 */
export function buildPlatformRegisterUrl(
  platformBaseUrl = getPlatformBaseUrl(),
): string {
  const base = trimTrailingSlash(platformBaseUrl);
  const path = YUVA_REGISTER_PATH;
  return base ? `${base}${path}` : path;
}

/**
 * Client redirect to platform login (modal via `#login`) when the user is not signed in.
 * Sets return cookies so Yuva can send the user back after auth.
 */
export function redirectToPlatformRegister(returnUrl?: string): void {
  if (typeof window === 'undefined') return;
  openPortalLoginWithReturn(returnUrl);
}

/** Yuva unauthorized / access-denied page for non-moderator users. */
export const YUVA_UNAUTHORIZED_ERROR_PATH = '/pages/error_msg/8';

/** Full URL on the Yuva host (`NEXT_PUBLIC_YUVA_BASE_URL`). */
export function buildYuvaUnauthorizedErrorUrl(
  yuvaBaseUrl = process.env.NEXT_PUBLIC_YUVA_BASE_URL ?? '',
): string {
  const base = trimTrailingSlash(yuvaBaseUrl);
  return base
    ? `${base}${YUVA_UNAUTHORIZED_ERROR_PATH}`
    : YUVA_UNAUTHORIZED_ERROR_PATH;
}

/** Client redirect when moderation routes reject a non-allowlisted user. */
export function redirectToYuvaUnauthorizedError(
  yuvaBaseUrl = process.env.NEXT_PUBLIC_YUVA_BASE_URL ?? '',
): void {
  if (typeof window === 'undefined') return;
  window.location.assign(buildYuvaUnauthorizedErrorUrl(yuvaBaseUrl));
}

export function buildPlatformLogoutUrl(platformBaseUrl: string): string {
  const base = trimTrailingSlash(platformBaseUrl);
  if (!base || isLocalOrUnsetBaseUrl(base)) {
    return '';
  }
  return `${base}/users/check_user_logout`;
}

/** Routes that require login (middleware). Author + moderation subsets below. */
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

/** Author self-service routes — login only (no ADMIN_USER_IDS allowlist). */
export const AUTHOR_ROUTE_PREFIXES = [
  '/create-written-story',
  '/my-stories',
  '/upload-podcast',
  '/upload-media',
  '/upload-reel',
] as const;

/** Moderation routes — login required; admin allowlist enforced in `(moderation)` layout. */
export const MODERATION_ROUTE_PREFIXES = [
  '/pending-submissions',
  '/approved-submissions',
  '/featured-content',
  '/review-submission',
] as const;

/** Moderation routes — login + ADMIN_USER_IDS (non-admins → Yuva error page). */
export const MODERATION_ADMIN_ROUTE_PREFIXES = [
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
