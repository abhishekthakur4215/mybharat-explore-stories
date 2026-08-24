import { MaskedAssetIcon } from '@/components/icons/MaskedAssetIcon';
import { getCdnAssetUrl } from '@/utils/cdn';

type IconProps = {
  className?: string;
};

export function WrittenTabIcon({ className }: IconProps) {
  return (
    <MaskedAssetIcon
      className={className}
      size={24}
      src={getCdnAssetUrl('journeys/storiesicon.svg')}
    />
  );
}

export function VideoTabIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" width="24" height="24" aria-hidden="true">
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}

export function GalleryTabIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" width="24" height="24" aria-hidden="true">
      <path d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z" />
    </svg>
  );
}

export function PodcastTabIcon({ className }: IconProps) {
  return (
    <MaskedAssetIcon
      className={className}
      size={24}
      src={getCdnAssetUrl('journeys/listenicon.svg')}
    />
  );
}

export function ReelTabIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" width="24" height="24" aria-hidden="true">
      <path d="M18 3v2h-2V3H8v2H6V3H4v18h2v-2h2v2h8v-2h2v2h2V3h-2zM8 17H6v-2h2v2zm0-4H6v-2h2v2zm0-4H6V7h2v2zm10 8h-2v-2h2v2zm0-4h-2v-2h2v2zm0-4h-2V7h2v2z" />
    </svg>
  );
}

export function FilterIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" width="18" height="18" aria-hidden="true">
      <path
        d="M4 6h16M7 12h10M10 18h4"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function SearchIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" width="18" height="18" aria-hidden="true">
      <circle cx="11" cy="11" r="8" stroke="currentColor" strokeWidth="2" />
      <path d="m21 21-4.35-4.35" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export const JOURNEY_TAB_ICONS = {
  written: WrittenTabIcon,
  articles: WrittenTabIcon,
  videos: VideoTabIcon,
  gallery: GalleryTabIcon,
  podcasts: PodcastTabIcon,
  reels: ReelTabIcon,
} as const;
