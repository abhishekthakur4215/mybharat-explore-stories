/**
 * Helper to construct CDN asset URLs dynamically from `process.env.NEXT_PUBLIC_CDN_BASE_URL`.
 * Base URL is fetched strictly from the environment variable (`.env`).
 * Appends `mybharat/assets/img/success-stories_images` separately for success-stories assets.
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
  let cleanPath = relativePath.replace(/^\/+/, '');

  const middlePart = 'mybharat/assets/img/success-stories_images';

  if (cleanPath.startsWith(middlePart)) {
    return baseUrl ? `${baseUrl}/${cleanPath}` : `/${cleanPath}`;
  }

  if (cleanPath.startsWith('assets/img/success-stories_images')) {
    cleanPath = `mybharat/${cleanPath}`;
    return baseUrl ? `${baseUrl}/${cleanPath}` : `/${cleanPath}`;
  }

  return baseUrl
    ? `${baseUrl}/${middlePart}/${cleanPath}`
    : `/${middlePart}/${cleanPath}`;
}
