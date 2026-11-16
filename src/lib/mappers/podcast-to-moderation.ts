import { buildModerationReviewHref } from '@/lib/api/moderation';
import { resolvePodcastEngagementCount } from '@/lib/mappers/podcast-to-admin-row';
import {
  PODCAST_MODERATION_STATUS,
  normalizePodcastStatusCode,
} from '@/lib/api/podcast-config';
import {
  formatPodcastDate,
  resolvePodcastId,
  resolvePodcastNumericId,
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
  status?: string | number,
): Extract<ModerationQueue, 'pending' | 'approved'> {
  const code = normalizePodcastStatusCode(status);
  if (code === PODCAST_MODERATION_STATUS.published) {
    return 'approved';
  }
  return 'pending';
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

function podcastTitleKey(item: PodcastApiItem): string {
  return firstString(item.title, item.post_title)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function hasStablePodcastIdentity(item: PodcastApiItem): boolean {
  return Boolean(
    item.encoded_id?.trim() ||
      item.podcast_key?.trim() ||
      item.slug?.trim() ||
      item.post_name?.trim(),
  );
}

/** Content signature for list rows that only have unstable numeric ids. */
function podcastContentSignature(item: PodcastApiItem): string | null {
  const title = podcastTitleKey(item);
  if (!title) return null;
  const date = firstString(
    item.publish_date,
    item.published_date,
    item.posted_date,
    item.date,
  )
    .trim()
    .slice(0, 10);
  const category = firstString(
    item.categories?.[0],
    item.interviewer_designation,
  )
    .trim()
    .toLowerCase();
  const status = String(item.status ?? '').trim();
  return `sig:${title}|${date}|${category}|${status}`;
}

/**
 * Dedupe keys for My Stories list — identity ids plus content signature when
 * the API omits slug/encoded_id and repeats the same row with new numeric ids.
 */
export function collectPodcastListDedupeKeys(item: PodcastApiItem): string[] {
  const keys = podcastItemIdentityKeys(item);
  if (hasStablePodcastIdentity(item)) {
    return [...new Set(keys)];
  }
  const sig = podcastContentSignature(item);
  return [...new Set(sig ? [sig, ...keys] : keys)];
}

/**
 * Collapse duplicate API items for the same podcast (slug vs encoded_id vs
 * post_id across status buckets). Keeps first occurrence — callers should
 * pass items in preferred status order.
 */
export function dedupePodcastApiItems(
  items: PodcastApiItem[],
): PodcastApiItem[] {
  const seenIds = new Set<string>();
  const unique: PodcastApiItem[] = [];

  for (const item of items) {
    const keys = collectPodcastListDedupeKeys(item);
    if (keys.length === 0) continue;
    if (keys.some((key) => seenIds.has(key))) continue;
    for (const key of keys) seenIds.add(key);
    unique.push(item);
  }

  return unique;
}

/**
 * Collapse duplicate moderation rows for the same podcast id
 * (inactive+draft double fetch, or repeated list pages).
 * Do not collapse by title alone — many episodes share titles.
 */
export function dedupePodcastModerationRows(
  rows: ModerationSubmissionRow[],
): ModerationSubmissionRow[] {
  const seenIds = new Set<string>();
  const unique: ModerationSubmissionRow[] = [];

  for (const row of rows) {
    const idKeys = [row.id, row.sourceId, `podcast-${row.sourceId}`]
      .map((value) => String(value ?? '').trim().toLowerCase())
      .filter(Boolean);

    if (idKeys.length > 0 && idKeys.some((key) => seenIds.has(key))) continue;

    for (const key of idKeys) seenIds.add(key);
    unique.push(row);
  }

  return unique;
}

export function mapPodcastToModerationRow(
  item: PodcastApiItem,
  queueOverride?: Extract<ModerationQueue, 'pending' | 'approved'>,
): ModerationSubmissionRow | null {
  const routeId = resolvePodcastId(item);
  const title = firstString(item.title, item.post_title);
  if (!routeId || !title) return null;

  const numericId = resolvePodcastNumericId(item);
  const submittedBy =
    firstString(
      item.author_name,
      item.author,
      item.created_by,
      item.interviewer_name,
    ) || '—';
  const dateRaw = firstString(
    item.publish_date,
    item.published_date,
    item.posted_date,
    item.post_date,
    item.date,
  );
  // interviewer_designation is category stash — do not use as state.
  const district =
    firstString(
      item.guests?.[0]?.intro,
      item.guests?.[0]?.location,
    ) || '—';
  const queue = queueOverride ?? resolveQueue(item.status);
  const statusCode = normalizePodcastStatusCode(item.status);
  const isPublished = statusCode === PODCAST_MODERATION_STATUS.published;

  return {
    id: `podcast-${routeId}`,
    sourceId: numericId || routeId,
    title,
    contentType: 'podcast',
    typeLabel: 'Podcast',
    submittedBy,
    userType: guessUserType(submittedBy),
    state: 'India',
    district,
    dateLabel: dateRaw ? formatPodcastDate(dateRaw) : '—',
    dateIso: dateRaw || undefined,
    queue,
    published: isPublished,
    statusDisplay:
      queue === 'approved'
        ? isPublished
          ? 'Approved'
          : 'Unpublished'
        : 'Pending',
    reviewHref: buildModerationReviewHref('podcast', routeId),
    views: resolvePodcastEngagementCount(
      item.views,
      item.views_count,
      item.view_count,
    ),
    likes: resolvePodcastEngagementCount(
      item.likes,
      item.likes_count,
      item.like_count,
    ),
  };
}

export function mapPodcastsToModerationRows(
  items: PodcastApiItem[],
  queueOverride?: Extract<ModerationQueue, 'pending' | 'approved'>,
): ModerationSubmissionRow[] {
  const seenItemKeys = new Set<string>();
  const dedupedItems: PodcastApiItem[] = [];

  for (const item of items) {
    const keys = podcastItemIdentityKeys(item);
    if (keys.length > 0 && keys.some((key) => seenItemKeys.has(key))) continue;
    for (const key of keys) seenItemKeys.add(key);
    dedupedItems.push(item);
  }

  return dedupePodcastModerationRows(
    dedupedItems
      .map((item) => mapPodcastToModerationRow(item, queueOverride))
      .filter((row): row is ModerationSubmissionRow => row !== null),
  );
}
