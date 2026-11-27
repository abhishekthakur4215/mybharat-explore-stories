/**
 * Moderator pages that use the admin header (same as the blog repo's
 * "Blogs Dashboard") instead of the public site header and footer.
 * These are all the pages in `src/app/(moderation)/`.
 *
 * Paths are as returned by `usePathname()`: without the `/success-stories`
 * basePath.
 */
export const MODERATOR_ADMIN_ROUTES = [
  '/pending-submissions',
  '/approved-submissions',
  '/featured-content',
] as const;

/** Dynamic moderator pages: `/review-submission/<type>/<id>/`. */
export const MODERATOR_ADMIN_ROUTE_PREFIXES = ['/review-submission/'] as const;

/** True when `pathname` is a moderator admin page (trailing slash optional). */
export function isModeratorAdminPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  const normalized =
    pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if ((MODERATOR_ADMIN_ROUTES as readonly string[]).includes(normalized)) {
    return true;
  }
  return MODERATOR_ADMIN_ROUTE_PREFIXES.some((prefix) =>
    normalized.startsWith(prefix),
  );
}
