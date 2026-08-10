import { CDN_BASE_URL } from '@/constants/constants';

const USERS_IMAGE_PATH =
  /\/users\/[^?#]*?\.(?:jpg|jpeg|png|gif|webp|svg|bmp|avif|ico)/i;

/**
 * Value for `author_img` on POST /post-blog.
 * Youth profile `profile_pic` is often a full CDN URL; WP expects `/users/...ext`.
 */
export function extractUsersPathForApi(
  raw: string | null | undefined,
): string {
  const s = String(raw ?? '').trim();
  if (!s) return '';

  if (s.startsWith('/users/')) {
    return s.split('?')[0]?.split('#')[0] ?? s;
  }

  if (/^https?:\/\//i.test(s)) {
    try {
      const pathname = new URL(s).pathname;
      if (pathname.startsWith('/users/')) {
        return pathname;
      }
    } catch {
      // fall through to regex
    }
  }

  const match = s.match(USERS_IMAGE_PATH);
  if (match?.[0]) return match[0];

  const withoutSlash = s.match(
    /users\/[^?#]*?\.(?:jpg|jpeg|png|gif|webp|svg|bmp|avif|ico)/i,
  );
  if (withoutSlash?.[0]) {
    const path = withoutSlash[0];
    return path.startsWith('/') ? path : `/${path}`;
  }

  return s;
}

function extractUsersImagePath(raw: string | null | undefined): string {
  const value = String(raw ?? '').trim();
  if (!value) return '';

  const withSlash = value.match(USERS_IMAGE_PATH);
  if (withSlash) return withSlash[0];

  const withoutSlash = value.match(
    /users\/[^?#]*?\.(?:jpg|jpeg|png|gif|webp|svg|bmp|avif|ico)/i,
  );
  if (withoutSlash) {
    const path = withoutSlash[0];
    return path.startsWith('/') ? path : `/${path}`;
  }

  return value;
}

/**
 * Display URL for header/profile portraits.
 * CDN-relative paths and `/users/...` URLs are rewritten to {@link CDN_BASE_URL}.
 */
export function authorImageDisplaySrc(
  raw: string | null | undefined,
  cdnOverride?: string,
): string {
  const cdn = (cdnOverride ?? CDN_BASE_URL ?? '').replace(/\/$/, '');
  const normalized = extractUsersImagePath(raw);
  if (!normalized) return '';

  if (/^https?:\/\//i.test(normalized)) {
    const usersPath = extractUsersImagePath(normalized);
    if (usersPath.startsWith('/users/') && cdn) {
      return `${cdn}${usersPath}`;
    }
    return normalized;
  }

  const path = normalized.startsWith('/') ? normalized : `/${normalized}`;
  if (!cdn) return path;
  return `${cdn}${path}`;
}
