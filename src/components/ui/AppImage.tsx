import NextImage, { type ImageProps } from 'next/image';

import { withAppBasePath } from '@/constants/constants';
import { getCdnAssetUrl } from '@/utils/cdn';

/**
 * next/image wrapper that prefixes local `/…` paths with `basePath`.
 *
 * Local paths use Next’s image optimizer. Remote `http(s):` URLs are served
 * unoptimized so the browser loads them directly — no `images.remotePatterns`
 * entry is required for env-driven CDN hosts (`NEXT_PUBLIC_CDN_BASE_URL`).
 *
 * `unoptimized` (and some custom-loader setups) skip Next’s basePath handling,
 * so local `/images/foo.jpg` is prefixed here before render.
 *
 * Use this instead of `next/image` everywhere so local, beta, and prod behave the same.
 */
const DEFAULT_FALLBACK_IMAGE = getCdnAssetUrl('featured/story-1.jpg');

function isRemoteSrc(src: ImageProps['src']): boolean {
  if (typeof src !== 'string') return false;
  const trimmed = src.trim();
  return (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('data:')
  );
}

function resolveSrc(src: ImageProps['src']): ImageProps['src'] {
  if (typeof src !== 'string') return src;
  const trimmed = src.trim();
  if (!trimmed) return DEFAULT_FALLBACK_IMAGE;
  return withAppBasePath(trimmed);
}

export default function AppImage({ src, unoptimized, ...props }: ImageProps) {
  const finalSrc =
    !src || (typeof src === 'string' && !src.trim())
      ? DEFAULT_FALLBACK_IMAGE
      : resolveSrc(src);
  const shouldUnoptimize = unoptimized ?? isRemoteSrc(finalSrc);

  return (
    <NextImage {...props} src={finalSrc} unoptimized={shouldUnoptimize} />
  );
}
