import { MaskedAssetIcon } from '@/components/icons/MaskedAssetIcon';
import { getCdnAssetUrl } from '@/utils/cdn';

type IconProps = {
  className?: string;
};

export function ModerationChevronIcon({ className }: IconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 18 18"
      width="18"
      height="18"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M4.5 6.75 9 11.25l4.5-4.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ModerationFilterIcon({ className }: IconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 20 20"
      width="18"
      height="18"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M3.333 5h13.334M5.833 10h8.334M8.333 15h3.334"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ModerationViewIcon({ className }: IconProps) {
  return (
    <MaskedAssetIcon
      className={className}
      size={18}
      src={getCdnAssetUrl('common/view-icon.svg')}
    />
  );
}

export function ModerationApproveIcon({ className }: IconProps) {
  return (
    <MaskedAssetIcon
      className={className}
      size={18}
      src={getCdnAssetUrl('common/approvedicon.svg')}
    />
  );
}

export function ModerationDeleteIcon({ className }: IconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 20 20"
      width="18"
      height="18"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M3.5 5.5h13M8 5.5V4a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v1.5M15.5 5.5l-.7 10.2a1.5 1.5 0 0 1-1.5 1.4H6.7a1.5 1.5 0 0 1-1.5-1.4L4.5 5.5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ModerationDisapproveIcon({ className }: IconProps) {
  return (
    <MaskedAssetIcon
      className={className}
      size={18}
      src={getCdnAssetUrl('common/closeicon.svg')}
    />
  );
}

export function ModerationStarIcon({ className }: IconProps) {
  return (
    <MaskedAssetIcon
      className={className}
      size={18}
      src={getCdnAssetUrl('common/featuredicon.svg')}
    />
  );
}

export function ModerationStarFilledIcon({ className }: IconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 20 20"
      width="18"
      height="18"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M10 2.5 12.06 7.4l5.19.4-3.95 3.35 1.2 5.05L10 13.9 5.5 16.2l1.2-5.05L2.75 7.8l5.19-.4L10 2.5Z" />
    </svg>
  );
}

export function ModerationClockIcon({ className }: IconProps) {
  return (
    <MaskedAssetIcon
      className={className}
      size={24}
      src={getCdnAssetUrl('common/pendingicon.svg')}
    />
  );
}

export function ModerationCheckIcon({ className }: IconProps) {
  return (
    <MaskedAssetIcon
      className={className}
      size={24}
      src={getCdnAssetUrl('common/approvedicon.svg')}
    />
  );
}

export function ModerationRejectIcon({ className }: IconProps) {
  return (
    <MaskedAssetIcon
      className={className}
      size={24}
      src={getCdnAssetUrl('common/closeicon.svg')}
    />
  );
}

export function ModerationTrendUpIcon({ className }: IconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 16 16"
      width="16"
      height="16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M3 11.5 7 7.5l2.5 2.5L13 4.5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M10 4.5h3v3"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ChevronLeftIcon({ className }: IconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 18 18"
      width="16"
      height="16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M11.25 4.5 6.75 9l4.5 4.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ChevronRightIcon({ className }: IconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 18 18"
      width="16"
      height="16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M6.75 4.5 11.25 9l-4.5 4.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function DragHandleIcon({ className }: IconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 20 20"
      width="18"
      height="18"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="7" cy="6" r="1.2" fill="currentColor" />
      <circle cx="13" cy="6" r="1.2" fill="currentColor" />
      <circle cx="7" cy="10" r="1.2" fill="currentColor" />
      <circle cx="13" cy="10" r="1.2" fill="currentColor" />
      <circle cx="7" cy="14" r="1.2" fill="currentColor" />
      <circle cx="13" cy="14" r="1.2" fill="currentColor" />
    </svg>
  );
}

export function ArrowUpIcon({ className }: IconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 18 18"
      width="16"
      height="16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M9 13.5V4.5M5.25 8.25 9 4.5l3.75 3.75"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ArrowDownIcon({ className }: IconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 18 18"
      width="16"
      height="16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M9 4.5v9M5.25 9.75 9 13.5l3.75-3.75"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
