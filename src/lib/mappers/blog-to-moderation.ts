import { BLOG_MODERATION_STATUS } from '@/lib/api/blog-moderation';
import { buildModerationReviewHref } from '@/lib/api/moderation';
import type { MasterDistrict, MasterState } from '@/lib/api/states-districts';
import { formatBlogDate } from '@/lib/mappers/blog-to-story';
import { resolveBlogLocation } from '@/lib/mappers/resolve-blog-location';
import type { BlogApiItem } from '@/types/blog';
import type {
  ModerationQueue,
  ModerationSubmissionRow,
  ModerationUserType,
} from '@/types/moderation';

function guessUserType(authorName: string): ModerationUserType {
  const lower = authorName.toLowerCase();
  if (lower.includes('admin')) return 'Admin';
  if (lower.includes('volunteer')) return 'Volunteer';
  return 'Youth';
}

function queueFromBlogStatus(status: number): ModerationQueue {
  if (
    status === BLOG_MODERATION_STATUS.published ||
    status === BLOG_MODERATION_STATUS.unpublished
  ) {
    return 'approved';
  }
  return 'pending';
}

export function mapBlogToModerationRow(
  item: BlogApiItem,
  queueOverride?: ModerationQueue,
  locationContext?: {
    states?: MasterState[];
    districts?: MasterDistrict[];
  },
): ModerationSubmissionRow | null {
  const title = item.blog_title?.trim();
  if (!title) return null;

  const id = String(item.blog_id);
  const submittedBy = item.author_name?.trim() || 'MY Bharat';
  const { state, district } = resolveBlogLocation(
    item,
    locationContext?.states,
    locationContext?.districts,
  );
  const status = Number(item.blog_status);
  const queue = queueOverride ?? queueFromBlogStatus(status);
  const isPublished = status === BLOG_MODERATION_STATUS.published;

  return {
    id: `written-${id}`,
    sourceId: id,
    title,
    contentType: 'written',
    typeLabel: 'Written Story',
    submittedBy,
    userType: guessUserType(submittedBy),
    state,
    district,
    dateLabel: formatBlogDate(item.posted_date),
    dateIso: item.posted_date,
    queue,
    published: isPublished,
    reviewHref: buildModerationReviewHref('written', id),
    views: '—',
    likes: '—',
  };
}

export function mapBlogsToModerationRows(
  items: BlogApiItem[],
  queueOverride?: ModerationQueue,
  locationContext?: {
    states?: MasterState[];
    districts?: MasterDistrict[];
  },
): ModerationSubmissionRow[] {
  return items
    .map((item) => mapBlogToModerationRow(item, queueOverride, locationContext))
    .filter((row): row is ModerationSubmissionRow => row !== null)
    .sort((a, b) => {
      const aTime = a.dateIso ? new Date(a.dateIso).getTime() : 0;
      const bTime = b.dateIso ? new Date(b.dateIso).getTime() : 0;
      return bTime - aTime;
    });
}
