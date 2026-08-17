/** App mount path (matches `next.config` `basePath`). */
export const APP_BASE_PATH = (
  process.env.NEXT_PUBLIC_BASE_PATH ?? '/success-stories'
).replace(/\/$/, '');

/** Prefix an app-relative path with `basePath`. */
export function appPath(path = ''): string {
  if (!path || path === '/') {
    return APP_BASE_PATH || '/';
  }
  const normalized = path.startsWith('/') ? path : `/${path}`;
  if (!APP_BASE_PATH) return normalized;
  return `${APP_BASE_PATH}${normalized}`;
}
