import NextImage, { type ImageProps } from 'next/image';

import { withAppBasePath } from '@/constants/constants';

/**
 * next/image wrapper that prefixes local `/…` paths with `basePath`.
 *
 * Needed because `images.unoptimized` (and some custom-loader setups) skip
 * Next’s basePath handling — so `/images/foo.jpg` 404s under `/success-stories`.
 * Remote `http(s):` / `data:` / `blob:` URLs are left unchanged.
 *
 * Use this instead of `next/image` everywhere so local, beta, and prod behave the same.
 */
const DEFAULT_FALLBACK_IMAGE = '/images/featured/story-1.jpg';

function resolveSrc(src: ImageProps['src']): ImageProps['src'] {
  if (typeof src !== 'string') return src;
  const trimmed = src.trim();
  if (!trimmed) return withAppBasePath(DEFAULT_FALLBACK_IMAGE);
  return withAppBasePath(trimmed);
}

export default function AppImage({ src, ...props }: ImageProps) {
  const finalSrc =
    !src || (typeof src === 'string' && !src.trim())
      ? withAppBasePath(DEFAULT_FALLBACK_IMAGE)
      : resolveSrc(src);
  return <NextImage {...props} src={finalSrc} />;
}
