import { getCdnAssetUrl } from '@/utils/cdn';

type MaskedAssetIconProps = {
  /** Path or full CDN URL, e.g. `common/view-icon.svg` or `https://cdn-beta...` */
  src: string;
  className?: string;
  size?: number;
};

/**
 * Renders an SVG via CSS mask so `currentColor` (active/hover/liked)
 * controls tint while loading the asset from CDN.
 */
export function MaskedAssetIcon({
  src,
  className,
  size = 20,
}: MaskedAssetIconProps) {
  const resolvedSrc =
    src.startsWith('http://') || src.startsWith('https://')
      ? src
      : getCdnAssetUrl(src);

  const mask = `url("${resolvedSrc}")`;

  return (
    <span
      className={className}
      style={{
        display: 'inline-block',
        width: size,
        height: size,
        flexShrink: 0,
        backgroundColor: 'currentColor',
        WebkitMaskImage: mask,
        maskImage: mask,
        WebkitMaskSize: 'contain',
        maskSize: 'contain',
        WebkitMaskRepeat: 'no-repeat',
        maskRepeat: 'no-repeat',
        WebkitMaskPosition: 'center',
        maskPosition: 'center',
      }}
      aria-hidden="true"
    />
  );
}
