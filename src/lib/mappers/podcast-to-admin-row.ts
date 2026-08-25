import type { AdminStoryRow, AdminStoryStatus } from '@/data/admin-stories';
import { parseAdminCreatedAtMs } from '@/data/admin-stories';
import type { PodcastEpisode } from '@/data/podcasts';
import { readPodcastMetaCache } from '@/lib/admin/podcast-meta-cache';
import { stripHtml } from '@/lib/mappers/blog-to-story';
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
  // "15 July, 2026" → "15 Jul"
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

function resolvePodcastAdminStatus(status?: string): AdminStoryStatus {
  const normalized = status?.trim().toLowerCase() ?? '';
  if (
    normalized === 'pending' ||
    normalized === 'inactive' ||
    normalized === '3'
  ) {
    return 'Pending';
  }
  if (
    normalized === 'rejected' ||
    normalized === 'disapproved' ||
    normalized === '2'
  ) {
    return 'Rejected';
  }
  if (normalized === 'draft' || normalized === '0') {
    return 'Draft';
  }
  return 'Published';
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

  // Prefer real taxonomy fields; interviewer_designation is an interim stash
  // because list-podcasts does not return categories yet.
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

  const status = resolvePodcastAdminStatus(item.status);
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
  const rows = items
    .map((item) => mapPodcastItemToAdminStoryRow(item, options))
    .filter((row): row is AdminStoryRow => row !== null);

  const seen = new Set<string>();
  const unique: AdminStoryRow[] = [];
  for (const row of rows) {
    const keys = [row.podcastId, row.id]
      .map((value) => String(value ?? '').trim().toLowerCase())
      .filter(Boolean);
    if (keys.some((key) => seen.has(key))) continue;
    for (const key of keys) seen.add(key);
    unique.push(row);
  }
  return unique;
}
