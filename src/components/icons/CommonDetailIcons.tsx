import { MaskedAssetIcon } from '@/components/icons/MaskedAssetIcon';
import { getCdnAssetUrl } from '@/utils/cdn';

type IconProps = {
  className?: string;
  size?: number;
};

export function FacebookShareIcon({ className, size = 20 }: IconProps) {
  return (
    <MaskedAssetIcon
      className={className}
      size={size}
      src="/images/common/facebook.svg"
    />
  );
}

export function LinkedInShareIcon({ className, size = 20 }: IconProps) {
  return (
    <MaskedAssetIcon
      className={className}
      size={size}
      src="/images/common/linkedin.svg"
    />
  );
}

export function WhatsAppShareIcon({ className, size = 20 }: IconProps) {
  return (
    <MaskedAssetIcon
      className={className}
      size={size}
      src="/images/common/whatsapp.svg"
    />
  );
}

export function LikedIcon({ className, size = 20 }: IconProps) {
  return (
    <MaskedAssetIcon
      className={className}
      size={size}
      src={getCdnAssetUrl('common/liked.svg')}
    />
  );
}

export function UnlikeIcon({ className, size = 20 }: IconProps) {
  return (
    <MaskedAssetIcon
      className={className}
      size={size}
      src={getCdnAssetUrl('common/unlike.svg')}
    />
  );
}

export function ViewIcon({ className, size = 16 }: IconProps) {
  return (
    <MaskedAssetIcon
      className={className}
      size={size}
      src={getCdnAssetUrl('common/view-icon.svg')}
    />
  );
}

export function StoriesTypeIcon({ className, size = 20 }: IconProps) {
  return (
    <MaskedAssetIcon
      className={className}
      size={size}
      src={getCdnAssetUrl('journeys/storiesicon.svg')}
    />
  );
}

export function ListenTypeIcon({ className, size = 20 }: IconProps) {
  return (
    <MaskedAssetIcon
      className={className}
      size={size}
      src={getCdnAssetUrl('journeys/listenicon.svg')}
    />
  );
}
