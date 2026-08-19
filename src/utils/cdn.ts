import { COMMON_CDN_BASE_URL } from '@/constants/constants';

const SUCCESS_STORIES_CDN_MIDDLE_PART =
  'mybharat/assets/img/success-stories_images';

/**
 * Helper to construct CDN asset URLs dynamically.
 * Requires `NEXT_PUBLIC_CDN_BASE_URL` or `NEXT_PUBLIC_BLOG_CDN_BASE_URL` via `COMMON_CDN_BASE_URL`.
 * Always ensures the middle part `mybharat/assets/img/success-stories_images` is included.
 *
 * Example:
 * `getCdnAssetUrl('common/view-icon.svg')` or `getCdnAssetUrl('/images/common/view-icon.svg')`
 */
export function getCdnAssetUrl(relativePath: string): string {
  if (!relativePath) return '';
  if (
    relativePath.startsWith('http://') ||
    relativePath.startsWith('https://')
  ) {
    return relativePath;
  }

  const baseUrl = COMMON_CDN_BASE_URL.replace(/\/+$/, '');
  if (!baseUrl) return relativePath;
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
