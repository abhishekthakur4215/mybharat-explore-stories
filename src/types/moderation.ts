/** Content kinds used in moderation tabs and review routes. */
export type ModerationContentType =
  | 'written'
  | 'article'
  | 'podcast'
  | 'reel'
  | 'media';

export type ModerationQueue = 'pending' | 'approved' | 'featured';

export type ModerationUserType =
  | 'Volunteer'
  | 'Youth'
  | 'Admin'
  | 'Unknown';

/** One row in Pending / Approved tables — API-mapped, UI-ready. */
export type ModerationSubmissionRow = {
  id: string;
  title: string;
  contentType: ModerationContentType;
  /** Display label, e.g. "Written Story" */
  typeLabel: string;
  submittedBy: string;
  userType: ModerationUserType;
  /** Not set for podcasts — the podcast API has no state/district. */
  state?: string;
  district?: string;
  /** ISO or display date string for submitted / approved */
  dateLabel: string;
  /** ISO date for client-side date-range filtering when present */
  dateIso?: string;
  queue: ModerationQueue;
  published?: boolean;
  /**
   * Human status from source API (Draft / Pending / Rejected / Published).
   * Prefer this over inferring from `queue` alone (featured view must not fake Approved).
   */
  statusDisplay?: string;
  /** Pre-built href to Review Submission (never hardcode in JSX). */
  reviewHref: string;
  sourceId: string;
  views?: string;
  likes?: string;
};

export type ModerationStatCard = {
  id: string;
  label: string;
  value: string;
  weekDelta: string;
  weekLabel: string;
  variant: 'pending' | 'approved' | 'rejected';
};

export type ModerationKpiWeekCounts = {
  pending: number;
  approved: number;
  rejected: number;
};

export type ModerationKpiCounts = ModerationKpiWeekCounts & {
  this_week: ModerationKpiWeekCounts;
};

export type ModerationFeaturedItem = {
  id: string;
  title: string;
  contentType: ModerationContentType;
  typeLabel: string;
  submittedBy: string;
  position: number;
  reviewHref: string;
  /** Featured-placement row id (API), used for reorder / delete / toggle. */
  featuredRecordId?: number;
  /** Source microservice content id (`content_id`). */
  contentId?: number;
  /** Filter fields — copied from approved submission when featured. */
  userType?: ModerationUserType;
  state?: string;
  district?: string;
  dateIso?: string;
  dateLabel?: string;
};

export type ModerationFiltersState = {
  states: string[];
  districts: string[];
  userTypes: string[];
  dateFrom: string;
  dateTo: string;
  /** Written Stories — sent to `POST /fetch-blog-list` (reference dashboard filters). */
  mbpId: string;
  userName: string;
  country: string;
  postCode: string;
  title: string;
  category: string;
  /** Approved queue only: '' | '0' | '1' */
  publishStatus: string;
};

export type ModerationTabId =
  | 'all'
  | 'article'
  | 'written'
  | 'podcast'
  | 'reels'
  | 'media';

export type ModerationNavIcon = 'clock' | 'tick' | 'star';

export type ModerationNavItem = {
  id: string;
  label: string;
  href: string;
  icon?: ModerationNavIcon;
  children?: ModerationNavItem[];
};
