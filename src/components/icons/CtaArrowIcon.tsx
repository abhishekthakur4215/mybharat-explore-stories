import { getCdnAssetUrl } from '@/utils/cdn';

type CtaArrowIconProps = {
  className?: string;
  /** Pixel size (square). Default 24. */
  size?: number;
  /**
   * On primary (filled) buttons the brand SVG is inverted to white so it
   * stays visible on the coral background.
   */
  onPrimary?: boolean;
};

const PRIMARY_INVERT_FILTER = 'brightness(0) invert(1)';

/**
 * Shared landing CTA arrow — hero SVG asset loaded from CDN.
 */
export function CtaArrowIcon({
  className,
  size = 24,
  onPrimary = false,
}: CtaArrowIconProps) {
  return (
    <img
      src={getCdnAssetUrl('hero/arrow-up-right.svg')}
      alt=""
      width={size}
      height={size}
      className={className}
      style={onPrimary ? { filter: PRIMARY_INVERT_FILTER } : undefined}
      aria-hidden="true"
    />
  );
}
