import { MODERATION_PATHS } from '@/lib/api/moderation';
import type {
  ModerationFiltersState,
  ModerationNavItem,
  ModerationStatCard,
  ModerationSubmissionRow,
  ModerationTabId,
  ModerationUserType,
} from '@/types/moderation';

/** Labels / static copy for moderation screens — not API payloads. */
export const MODERATION_COPY = {
  pending: {
    title: 'Pending submissions',
    subtitle:
      'Review, verify, and moderate success story submissions before they are published.',
  },
  approved: {
    title: 'Approved submissions',
    subtitle:
      'Manage published success stories and control their visibility on the platform.',
  },
  featured: {
    title: 'Homepage featured content',
    subtitle: 'Manage featured content across the landing page',
  },
  review: {
    title: 'Review Submission',
    subtitle:
      'Review the submitted content, verify details, and decide whether to approve, reject, or request changes before publishing.',
  },
} as const;

/** Featured content screen — all types in one tab. */
export const MODERATION_TABS: { id: ModerationTabId; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'written', label: 'Written Stories' },
  { id: 'podcast', label: 'Podcasts' },
  // Temporarily hidden until their moderation APIs are ready:
  // { id: 'reel', label: 'Reels' },
  // { id: 'media', label: 'Media' },
];

/** Pending / approved queue — articles and written stories are separate tabs. */
export const MODERATION_QUEUE_TABS: { id: ModerationTabId; label: string }[] = [
  { id: 'article', label: 'Article' },
  { id: 'written', label: 'Written Stories' },
  { id: 'podcast', label: 'Podcasts' },
];

export const MODERATION_HIDDEN_CONTENT_TYPES = ['reel', 'media'] as const;

export const MODERATION_NAV: ModerationNavItem[] = [
  {
    id: 'pending',
    label: 'Pending Submissions',
    href: MODERATION_PATHS.pending,
    icon: 'clock',
  },
  {
    id: 'approved',
    label: 'Approved submissions',
    href: MODERATION_PATHS.approved,
    icon: 'tick',
  },
  {
    id: 'featured',
    label: 'Featured content',
    href: MODERATION_PATHS.featured,
    icon: 'star',
  },
];

/** KPI card labels — values come from blog + article KPI endpoints. */
export const MODERATION_STAT_CARDS: ModerationStatCard[] = [
  {
    id: 'pending',
    label: 'Pending Review',
    value: '—',
    weekDelta: '—',
    weekLabel: 'This week',
    variant: 'pending',
  },
  {
    id: 'approved',
    label: 'Approved',
    value: '—',
    weekDelta: '—',
    weekLabel: 'This week',
    variant: 'approved',
  },
  {
    id: 'rejected',
    label: 'Rejected',
    value: '—',
    weekDelta: '—',
    weekLabel: 'This week',
    variant: 'rejected',
  },
];

export const EMPTY_MODERATION_FILTERS: ModerationFiltersState = {
  states: [],
  districts: [],
  userTypes: [],
  dateFrom: '',
  dateTo: '',
  mbpId: '',
  userName: '',
  country: '',
  postCode: '',
  title: '',
  category: '',
  publishStatus: '',
};

export const MODERATION_USER_TYPES: ModerationUserType[] = [
  'Volunteer',
  'Youth',
  'Admin',
];

export const MODERATION_DATE_PRESETS = [
  { id: '7', label: 'Last 7 days', days: 7 },
  { id: '30', label: 'Last 30 days', days: 30 },
  { id: '90', label: 'Last 90 days', days: 90 },
] as const;

/**
 * Static Reels / Media rows until those listing APIs are provided.
 * Do not treat as production content.
 */
export const MODERATION_STATIC_PENDING_ROWS: ModerationSubmissionRow[] = [
  {
    id: 'static-reel-1',
    sourceId: 'static-reel-1',
    title: 'Youth Climate Rally Highlights',
    contentType: 'reel',
    typeLabel: 'Reel',
    submittedBy: 'Aanya Sharma',
    userType: 'Youth',
    state: 'Delhi',
    district: 'New Delhi',
    dateLabel: '12 Jul 2026',
    dateIso: '2026-07-12',
    queue: 'pending',
    reviewHref: '/review-submission/reel/static-reel-1',
  },
  {
    id: 'static-media-1',
    sourceId: 'static-media-1',
    title: 'Community Skill Workshop Gallery',
    contentType: 'media',
    typeLabel: 'Media',
    submittedBy: 'Rohan Patel',
    userType: 'Volunteer',
    state: 'Gujarat',
    district: 'Ahmedabad',
    dateLabel: '10 Jul 2026',
    dateIso: '2026-07-10',
    queue: 'pending',
    reviewHref: '/review-submission/media/static-media-1',
  },
];

export const MODERATION_STATIC_APPROVED_ROWS: ModerationSubmissionRow[] = [
  {
    id: 'static-reel-2',
    sourceId: 'static-reel-2',
    title: 'Volunteer Day Closing Moments',
    contentType: 'reel',
    typeLabel: 'Reel',
    submittedBy: 'Meera Iyer',
    userType: 'Volunteer',
    state: 'Tamil Nadu',
    district: 'Chennai',
    dateLabel: '5 Jul 2026',
    dateIso: '2026-07-05',
    queue: 'approved',
    published: true,
    reviewHref: '/review-submission/reel/static-reel-2',
  },
];
