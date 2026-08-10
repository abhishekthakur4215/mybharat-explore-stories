/**
 * Helper to construct CDN asset URLs dynamically from `process.env.NEXT_PUBLIC_CDN_BASE_URL`.
 * The CDN base URL is fetched strictly from the environment variable (`.env`).
 * Automatically handles trailing and leading slashes to prevent duplicated slashes.
 */
export function getCdnAssetUrl(relativePath: string): string {
  if (!relativePath) return '';
  if (
    relativePath.startsWith('http://') ||
    relativePath.startsWith('https://')
  ) {
    return relativePath;
  }
  const baseUrl = (process.env.NEXT_PUBLIC_CDN_BASE_URL || '').replace(
    /\/+$/,
    '',
  );
  const cleanPath = relativePath.replace(/^\/+/, '');
  return baseUrl ? `${baseUrl}/${cleanPath}` : relativePath;
}
