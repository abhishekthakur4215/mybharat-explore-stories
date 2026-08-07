import { withAppBasePath } from '@/constants/constants';

type MaskedAssetIconProps = {
  /** Path under `public/`, e.g. `/images/common/facebook.svg`. */
  src: string;
  className?: string;
  size?: number;
};

/**
 * Renders a local SVG via CSS mask so `currentColor` (active/hover/liked)
 * still controls tint — plain `<img>` cannot inherit color.
 */
export function MaskedAssetIcon({
  src,
  className,
  size = 20,
}: MaskedAssetIconProps) {
  const mask = `url(${withAppBasePath(src)})`;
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
