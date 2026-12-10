import { MaskedAssetIcon } from '@/components/icons/MaskedAssetIcon';
import { getCdnAssetUrl } from '@/utils/cdn';
import { MdPlayCircleFilled } from 'react-icons/md';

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
  return <MdPlayCircleFilled className={className} size={24} aria-hidden="true" />;
}

export function GalleryTabIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" width="24" height="24" aria-hidden="true">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Zm2.5 4.25a1.75 1.75 0 1 0 0 3.5 1.75 1.75 0 0 0 0-3.5Zm10 10.75-4.3-5.73a.75.75 0 0 0-1.2 0l-2.65 3.53-1.45-1.82a.75.75 0 0 0-1.18.02L5.5 18h13Z"
      />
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
    <svg
      className={className}
      viewBox="0 0 24 24"
      width="24"
      height="24"
      aria-hidden="true"
    >
      <path
        fill="currentColor"
        d="M4.5 2.5h3.7L7.1 6H3.5l1-3.5Zm5.4 0h4.2L13 6H8.9l1-3.5Zm5.9 0h3.7l1 3.5h-3.7l-1-3.5Z"
      />
      <path
        fill="currentColor"
        d="M3 7.5h18v10.8a3.7 3.7 0 0 1-3.7 3.7H6.7A3.7 3.7 0 0 1 3 18.3V7.5Z"
      />
      <path d="M10 10v7l5.5-3.5L10 10Z" fill="white" />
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
