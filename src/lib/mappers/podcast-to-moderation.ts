import { buildModerationReviewHref } from '@/lib/api/moderation-config';
import {
  formatPodcastDate,
  resolvePodcastId,
} from '@/lib/mappers/podcast-to-ui';
import type { PodcastApiItem } from '@/types/podcast';
import type {
  ModerationQueue,
  ModerationSubmissionRow,
  ModerationUserType,
} from '@/types/moderation';

function firstString(...values: Array<string | undefined | null>): string {
  for (const value of values) {
    const trimmed = value?.trim();
    if (trimmed) return trimmed;
  }
  return '';
}

function guessUserType(name: string): ModerationUserType {
  const lower = name.toLowerCase();
  if (lower.includes('admin')) return 'Admin';
  if (lower.includes('volunteer')) return 'Volunteer';
  return 'Youth';
}

function resolveQueue(status?: string): Extract<ModerationQueue, 'pending' | 'approved'> {
  const normalized = status?.trim().toLowerCase() ?? '';
  if (
    normalized === 'pending' ||
    normalized === 'draft' ||
    normalized === 'inactive' ||
    normalized === '0' ||
    normalized === '3'
  ) {
    return 'pending';
  }

  // The public landing feed contains published podcasts and may omit status.
  return 'approved';
}

export function mapPodcastToModerationRow(
  item: PodcastApiItem,
): ModerationSubmissionRow | null {
  const id = resolvePodcastId(item);
  const title = firstString(item.title, item.post_title);
  if (!id || !title) return null;

  const submittedBy = firstString(item.interviewer_name, 'MY Bharat Podcast');
  const dateRaw = firstString(
    item.publish_date,
    item.posted_date,
    item.date,
  );
  // Match the detail page, which falls back to "India" when the podcast feed
  // has no designation/guest location (see mapPodcastItemToDetailContent).
  const locationHint =
    firstString(item.interviewer_designation, item.guests?.[0]?.location) ||
    'India';
  const queue = resolveQueue(item.status);

  return {
    id: `podcast-${id}`,
    sourceId: id,
    title,
    contentType: 'podcast',
    typeLabel: 'Podcast',
    submittedBy,
    userType: guessUserType(submittedBy),
    state: locationHint || '—',
    district: '—',
    dateLabel: dateRaw ? formatPodcastDate(dateRaw) : '—',
    dateIso: dateRaw || undefined,
    queue,
    published: queue === 'approved',
    reviewHref: buildModerationReviewHref('podcast', id),
  };
}

export function mapPodcastsToModerationRows(
  items: PodcastApiItem[],
): ModerationSubmissionRow[] {
  return items
    .map(mapPodcastToModerationRow)
    .filter((row): row is ModerationSubmissionRow => row !== null);
}
