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
  /** Stored media variant when `type === 'Media'`. */
  mediaType?: 'image_gallery' | 'video_gallery';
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

/** When true, gallery variants appear in the Content Type filter. */
export const SHOW_MEDIA_CONTENT_TYPE_FILTER = true;

/** Filter option labels — Reel is live via fetch-reels. */
export const ADMIN_CONTENT_TYPES = [
  'All',
  'Article',
  'Blog',
  'Podcast',
  'Reel',
  ...(SHOW_MEDIA_CONTENT_TYPE_FILTER
    ? (['Image Gallery', 'Video'] as const)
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
