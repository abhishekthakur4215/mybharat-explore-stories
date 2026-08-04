export type AdminStoryStatus = 'Published' | 'Draft' | 'Submitted';

export type AdminStoryType =
  | 'Article'
  | 'Written Story'
  | 'Podcast'
  | 'Reel'
  | 'Media';

export type AdminStoryRow = {
  id: string;
  /**
   * Numeric articles API id for engagement (`/articles/:id/engagement`).
   * Prefer this over UUID `id` when calling view/like APIs.
   */
  articleId?: number;
  title: string;
  type: AdminStoryType;
  category: string;
  createdBy: string;
  dateCreated: string;
  status: AdminStoryStatus;
  views: string;
  likes: string;
};

/**
 * When true, Reel and Media appear in the Content Type filter.
 * Keep false until those content APIs are wired into management.
 */
export const SHOW_REEL_MEDIA_CONTENT_TYPE_FILTER = false;

/** Filter option labels — static until admin APIs are wired. */
export const ADMIN_CONTENT_TYPES = [
  'All',
  'Article',
  'Written Story',
  'Podcast',
  ...(SHOW_REEL_MEDIA_CONTENT_TYPE_FILTER
    ? (['Reel', 'Media'] as const)
    : []),
] as const;

export const ADMIN_CATEGORIES = [
  'All',
  'Volunteering',
  'Community',
  'Health Tech',
  'Agriculture',
  'Social Impact',
  'Environment',
] as const;

export const ADMIN_STATUSES = [
  'All',
  'Published',
  'Draft',
] as const;

export const ADMIN_DATE_RANGES = [
  'All',
  'Last 7 days',
  'Last 30 days',
  'Last 90 days',
  'This year',
] as const;
