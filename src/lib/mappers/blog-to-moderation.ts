import { BLOG_MODERATION_STATUS } from '@/lib/api/blog-moderation-config';
import { buildModerationReviewHref } from '@/lib/api/moderation-config';
import { formatBlogDate } from '@/lib/mappers/blog-to-story';
import type { BlogApiItem } from '@/types/blog';
import type {
  ModerationQueue,
  ModerationSubmissionRow,
  ModerationUserType,
} from '@/types/moderation';

function firstNonEmpty(...values: Array<string | number | null | undefined>) {
  for (const value of values) {
    const text = String(value ?? '').trim();
    if (text) return text;
  }
  return '';
}

function parseLocationFromAddress(address?: string): {
  state: string;
  district: string;
} {
  const raw = address?.trim() ?? '';
  if (!raw) return { state: '', district: '' };

  const parts = raw
    .split(/[,/|]/)
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length >= 2) {
    return { district: parts[0], state: parts[parts.length - 1] };
  }

  return { state: parts[0] ?? '', district: '' };
}

function resolveLocation(item: BlogApiItem): { state: string; district: string } {
  const fromAddress = parseLocationFromAddress(item.author_address);
  const state = firstNonEmpty(
    item.author_state,
    item.state,
    fromAddress.state,
  );
  const district = firstNonEmpty(
    item.author_city,
    item.author_district,
    item.district,
    fromAddress.district,
  );

  return {
    state: state || '—',
    district: district || '—',
  };
}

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
): ModerationSubmissionRow | null {
  const title = item.blog_title?.trim();
  if (!title) return null;

  const id = String(item.blog_id);
  const submittedBy = item.author_name?.trim() || 'MY Bharat';
  const { state, district } = resolveLocation(item);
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
  };
}

export function mapBlogsToModerationRows(
  items: BlogApiItem[],
  queueOverride?: ModerationQueue,
): ModerationSubmissionRow[] {
  return items
    .map((item) => mapBlogToModerationRow(item, queueOverride))
    .filter((row): row is ModerationSubmissionRow => row !== null)
    .sort((a, b) => {
      const aTime = a.dateIso ? new Date(a.dateIso).getTime() : 0;
      const bTime = b.dateIso ? new Date(b.dateIso).getTime() : 0;
      return bTime - aTime;
    });
}
