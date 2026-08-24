import { parseIstTimestampMs } from '@/lib/datetime/ist';

export type AdminStoryStatus =
  | 'Published'
  | 'Unpublished'
  | 'Draft'
  | 'Pending'
  | 'Rejected';

export type AdminStoryType =
  | 'Article'
  | 'Blog'
  | 'Podcast'
  | 'Reel'
  | 'Media';

export type AdminStoryRow = {
  id: string;
  /**
   * Numeric articles API id (e.g. for view/like actions).
   * Prefer this over UUID `id` when calling article APIs by numeric id.
   */
  articleId?: number;
  /** Numeric WP blog id for written stories (`written-{id}` rows). */
  blogId?: number;
  /** Encoded podcast id preferred for edit (`get-detail-admin` / `update-podcast`). */
  podcastId?: string;
  title: string;
  type: AdminStoryType;
  category: string;
  createdBy: string;
  dateCreated: string;
  /** Epoch ms for cross-type date sort (newest first). */
  createdAtMs?: number;
  status: AdminStoryStatus;
  views: string;
  likes: string;
};

/** Parse API date strings into epoch ms for sorting; 0 when unknown. */
export function parseAdminCreatedAtMs(raw?: string | null): number {
  return parseIstTimestampMs(raw);
}

/**
 * When true, Reel and Media appear in the Content Type filter.
 * Keep false until those content APIs are wired into management.
 */
export const SHOW_REEL_MEDIA_CONTENT_TYPE_FILTER = false;

/** Filter option labels — static until admin APIs are wired. */
export const ADMIN_CONTENT_TYPES = [
  'All',
  'Article',
  'Blog',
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
  'Unpublished',
  'Draft',
  'Pending',
  'Rejected',
] as const;

export const ADMIN_DATE_RANGES = [
  'All',
  'Last 7 days',
  'Last 30 days',
  'Last 90 days',
  'This year',
] as const;
