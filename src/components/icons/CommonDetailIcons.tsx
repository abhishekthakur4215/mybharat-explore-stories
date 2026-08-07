import { MaskedAssetIcon } from '@/components/icons/MaskedAssetIcon';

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
      src="/images/common/liked.svg"
    />
  );
}

export function UnlikeIcon({ className, size = 20 }: IconProps) {
  return (
    <MaskedAssetIcon
      className={className}
      size={size}
      src="/images/common/unlike.svg"
    />
  );
}

export function StoriesTypeIcon({ className, size = 20 }: IconProps) {
  return (
    <MaskedAssetIcon
      className={className}
      size={size}
      src="/images/journeys/storiesicon.svg"
    />
  );
}

export function ListenTypeIcon({ className, size = 20 }: IconProps) {
  return (
    <MaskedAssetIcon
      className={className}
      size={size}
      src="/images/journeys/listenicon.svg"
    />
  );
}
