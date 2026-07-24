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
function resolveSrc(src: ImageProps['src']): ImageProps['src'] {
  if (typeof src !== 'string') return src;
  return withAppBasePath(src);
}

export default function AppImage({ src, ...props }: ImageProps) {
  return <NextImage {...props} src={resolveSrc(src)} />;
}
