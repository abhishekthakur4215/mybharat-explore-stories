import type { AdminStoryRow, AdminStoryStatus } from '@/data/admin-stories';
import { parseAdminCreatedAtMs } from '@/data/admin-stories';
import type { PodcastEpisode } from '@/data/podcasts';
import {
  PODCAST_MODERATION_STATUS,
  normalizePodcastStatusCode,
  type PodcastModerationStatusCode,
} from '@/lib/api/podcast-config';
import { readPodcastMetaCache } from '@/lib/admin/podcast-meta-cache';
import { stripHtml } from '@/lib/mappers/blog-to-story';
import {
  collectPodcastListDedupeKeys,
  dedupePodcastApiItems,
} from '@/lib/mappers/podcast-to-moderation';
import {
  formatPodcastDate,
  resolvePodcastId,
} from '@/lib/mappers/podcast-to-ui';
import { firstString } from '@/lib/strings';
import type { PodcastApiItem } from '@/types/podcast';

function decodeAdminText(value?: string | null): string {
  return stripHtml(value ?? '');
}

function shortAdminDate(raw?: string): string {
  if (!raw) return '—';
  const formatted = formatPodcastDate(raw);
  const match = formatted.match(/^(\d{1,2})\s+([A-Za-z]+)/);
  if (match) {
    return `${match[1]} ${match[2].slice(0, 3)}`;
  }
  return formatted || '—';
}

function stripUnit(value: string): string {
  return value.replace(/\s*(Views?|Likes?)\s*$/i, '').trim() || '—';
}

export function resolvePodcastEngagementCount(
  ...candidates: Array<string | number | null | undefined>
): string {
  for (const candidate of candidates) {
    if (candidate === null || candidate === undefined) continue;
    const text = String(candidate).trim();
    if (!text) continue;
    return stripUnit(text);
  }
  return '—';
}

export function mapPodcastStatusToAdmin(
  status: string | number | null | undefined,
): AdminStoryStatus {
  const code = normalizePodcastStatusCode(status);
  if (
    code === PODCAST_MODERATION_STATUS.unpublished ||
    code === PODCAST_MODERATION_STATUS.draft
  ) {
    return 'Unpublished';
  }
  if (code === PODCAST_MODERATION_STATUS.pending) return 'Pending';
  if (code === PODCAST_MODERATION_STATUS.rejected) return 'Rejected';
  if (code === PODCAST_MODERATION_STATUS.published) return 'Published';
  return 'Draft';
}

/**
 * Map UI status filter → single podcast list `status` integer (article parity).
 * Omit when zero or multiple statuses are selected so all statuses load together.
 */
export function adminStatusToPodcastListStatus(
  statuses: string[],
): PodcastModerationStatusCode | undefined {
  if (statuses.length !== 1) return undefined;
  if (statuses[0] === 'Draft') return PODCAST_MODERATION_STATUS.draft;
  if (statuses[0] === 'Unpublished') {
    return PODCAST_MODERATION_STATUS.unpublished;
  }
  if (statuses[0] === 'Pending') return PODCAST_MODERATION_STATUS.pending;
  if (statuses[0] === 'Rejected') return PODCAST_MODERATION_STATUS.rejected;
  if (statuses[0] === 'Published') {
    return PODCAST_MODERATION_STATUS.published;
  }
  return undefined;
}

/**
 * Map UI status filter → podcast list `status` integer(s).
 * Used by moderation bucket helpers — not My Stories single-list fetch.
 */
export function adminStatusToPodcastStatuses(
  statuses: string[],
): number[] | undefined {
  const mapLabel = (label: string): number | null => {
    if (label === 'Draft') return PODCAST_MODERATION_STATUS.draft;
    if (label === 'Unpublished') return PODCAST_MODERATION_STATUS.unpublished;
    if (label === 'Pending') return PODCAST_MODERATION_STATUS.pending;
    if (label === 'Rejected') return PODCAST_MODERATION_STATUS.rejected;
    if (label === 'Published') return PODCAST_MODERATION_STATUS.published;
    return null;
  };

  if (statuses.length === 0) {
    return [
      PODCAST_MODERATION_STATUS.published,
      PODCAST_MODERATION_STATUS.rejected,
      PODCAST_MODERATION_STATUS.pending,
      PODCAST_MODERATION_STATUS.draft,
    ];
  }

  if (statuses.length === 1) {
    const code = mapLabel(statuses[0]!);
    return code === null ? undefined : [code];
  }

  const codes = new Set<number>();
  for (const label of statuses) {
    const code = mapLabel(label);
    if (code !== null) codes.add(code);
  }
  return codes.size > 0 ? [...codes] : undefined;
}

/** Map live podcast API item → management table row (same ids as detail routes). */
export function mapPodcastItemToAdminStoryRow(
  item: PodcastApiItem,
  options?: { createdByFallback?: string },
): AdminStoryRow | null {
  const id = resolvePodcastId(item);
  const title = decodeAdminText(firstString(item.title, item.post_title));
  if (!id || !title) return null;

  const cached = readPodcastMetaCache([
    id,
    item.encoded_id,
    item.post_id,
    item.id,
    title,
  ]);

  const category =
    decodeAdminText(
      item.categories?.[0] ||
        item.tags?.[0] ||
        item.interviewer_designation ||
        cached?.category,
    ) || '—';
  const createdBy =
    decodeAdminText(
      firstString(
        item.author_name,
        item.author,
        item.created_by,
        item.interviewer_name,
        cached?.authorName,
        options?.createdByFallback,
      ),
    ) || '—';
  const dateRaw = firstString(
    item.publish_date,
    item.published_date,
    item.posted_date,
    item.date,
  );

  const status = mapPodcastStatusToAdmin(item.status);
  const isPublished = status === 'Published';

  return {
    id,
    podcastId: firstString(
      item.encoded_id,
      item.podcast_key,
      item.post_id,
      item.podcast_id,
      item.id,
      id,
    ),
    title,
    type: 'Podcast',
    category,
    createdBy,
    dateCreated: shortAdminDate(dateRaw),
    createdAtMs: parseAdminCreatedAtMs(dateRaw),
    status,
    views: isPublished
      ? resolvePodcastEngagementCount(
          item.views,
          item.view_count,
          item.views_count,
        )
      : '—',
    likes: isPublished
      ? resolvePodcastEngagementCount(
          item.likes,
          item.like_count,
          item.likes_count,
        )
      : '—',
  };
}

/** Map browser/landing episode card → management table row. */
export function mapPodcastEpisodeToAdminStoryRow(
  episode: PodcastEpisode,
): AdminStoryRow {
  return {
    id: episode.id,
    title: decodeAdminText(episode.title) || episode.title,
    type: 'Podcast',
    category: decodeAdminText(episode.tags[0]) || '—',
    createdBy: '—',
    dateCreated: shortAdminDate(episode.date),
    createdAtMs: parseAdminCreatedAtMs(episode.date),
    status: 'Published',
    views: stripUnit(episode.views),
    likes: stripUnit(episode.likes),
  };
}

export function mapPodcastItemsToAdminStoryRows(
  items: PodcastApiItem[],
  options?: { createdByFallback?: string },
): AdminStoryRow[] {
  const deduped = dedupePodcastApiItems(items);
  const rows = deduped
    .map((item) => mapPodcastItemToAdminStoryRow(item, options))
    .filter((row): row is AdminStoryRow => row !== null);

  const seen = new Set<string>();
  const unique: AdminStoryRow[] = [];
  for (const row of rows) {
    const keys = [
      row.podcastId,
      row.id,
      `sig:${row.title.trim().toLowerCase()}|${row.dateCreated}|${row.status}|${row.category}`,
    ]
      .map((value) => String(value ?? '').trim().toLowerCase())
      .filter(Boolean);
    if (keys.some((key) => seen.has(key))) continue;
    for (const key of keys) seen.add(key);
    unique.push(row);
  }
  return unique;
}
