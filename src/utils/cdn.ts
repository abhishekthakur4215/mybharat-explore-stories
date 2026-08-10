const DEFAULT_CDN_BASE_URL = 'https://cdn-beta.mybharats.in';
const SUCCESS_STORIES_CDN_MIDDLE_PART =
  'mybharat/assets/img/success-stories_images';

/**
 * Helper to construct CDN asset URLs dynamically.
 * Reads `process.env.NEXT_PUBLIC_CDN_BASE_URL` from environment (defaults to `https://cdn-beta.mybharats.in`).
 * Always ensures the middle part `mybharat/assets/img/success-stories_images` is included.
 *
 * Example:
 * `getCdnAssetUrl('common/view-icon.svg')` or `getCdnAssetUrl('/images/common/view-icon.svg')`
 * -> `https://cdn-beta.mybharats.in/mybharat/assets/img/success-stories_images/common/view-icon.svg`
 */
export function getCdnAssetUrl(relativePath: string): string {
  if (!relativePath) return '';
  if (
    relativePath.startsWith('http://') ||
    relativePath.startsWith('https://')
  ) {
    return relativePath;
  }

  const rawBase =
    process.env.NEXT_PUBLIC_CDN_BASE_URL || DEFAULT_CDN_BASE_URL;
  const baseUrl = rawBase.replace(/\/+$/, '');
  let cleanPath = relativePath.replace(/^\/+/, '');

  if (cleanPath.startsWith('images/')) {
    cleanPath = cleanPath.replace(/^images\//, '');
  }

  if (cleanPath.startsWith(SUCCESS_STORIES_CDN_MIDDLE_PART)) {
    return `${baseUrl}/${cleanPath}`;
  }

  if (cleanPath.startsWith('assets/img/success-stories_images')) {
    cleanPath = `mybharat/${cleanPath}`;
    return `${baseUrl}/${cleanPath}`;
  }

  return `${baseUrl}/${SUCCESS_STORIES_CDN_MIDDLE_PART}/${cleanPath}`;
}
