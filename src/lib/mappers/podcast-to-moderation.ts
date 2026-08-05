import { buildModerationReviewHref } from '@/lib/api/moderation-config';
import {
  formatPodcastDate,
  resolvePodcastId,
} from '@/lib/mappers/podcast-to-ui';
import { firstString } from '@/lib/strings';
import type { PodcastApiItem } from '@/types/podcast';
import type {
  ModerationQueue,
  ModerationSubmissionRow,
  ModerationUserType,
} from '@/types/moderation';

function guessUserType(name: string): ModerationUserType {
  const lower = name.toLowerCase();
  if (lower.includes('admin')) return 'Admin';
  if (lower.includes('volunteer')) return 'Volunteer';
  return 'Youth';
}

function resolveQueue(
  status?: string,
): Extract<ModerationQueue, 'pending' | 'approved'> {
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

  // Published / active / missing status (public feed) → approved only.
  return 'approved';
}

/** All known ids for one podcast — used to collapse slug vs encoded_id duplicates. */
export function podcastItemIdentityKeys(item: PodcastApiItem): string[] {
  return [
    item.slug,
    item.post_name,
    item.encoded_id,
    item.podcast_key,
    item.podcast_id,
    item.post_id,
    item.id,
  ]
    .map((value) => String(value ?? '').trim().toLowerCase())
    .filter(Boolean);
}

function normalizeTitleKey(title: string): string {
  return title.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Collapse duplicate moderation rows for the same podcast
 * (auth list encoded id + public feed slug, or inactive+draft double fetch).
 */
export function dedupePodcastModerationRows(
  rows: ModerationSubmissionRow[],
): ModerationSubmissionRow[] {
  const seenIds = new Set<string>();
  const seenTitles = new Set<string>();
  const unique: ModerationSubmissionRow[] = [];

  for (const row of rows) {
    const idKeys = [row.id, row.sourceId, `podcast-${row.sourceId}`]
      .map((value) => String(value ?? '').trim().toLowerCase())
      .filter(Boolean);
    const titleKey = normalizeTitleKey(row.title);

    if (idKeys.some((key) => seenIds.has(key))) continue;
    if (titleKey && seenTitles.has(titleKey)) continue;

    for (const key of idKeys) seenIds.add(key);
    if (titleKey) seenTitles.add(titleKey);
    unique.push(row);
  }

  return unique;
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
  const seenItemKeys = new Set<string>();
  const dedupedItems: PodcastApiItem[] = [];

  for (const item of items) {
    const keys = podcastItemIdentityKeys(item);
    const titleKey = normalizeTitleKey(
      firstString(item.title, item.post_title),
    );
    if (keys.some((key) => seenItemKeys.has(key))) continue;
    if (titleKey && seenItemKeys.has(`title:${titleKey}`)) continue;
    for (const key of keys) seenItemKeys.add(key);
    if (titleKey) seenItemKeys.add(`title:${titleKey}`);
    dedupedItems.push(item);
  }

  return dedupePodcastModerationRows(
    dedupedItems
      .map(mapPodcastToModerationRow)
      .filter((row): row is ModerationSubmissionRow => row !== null),
  );
}
