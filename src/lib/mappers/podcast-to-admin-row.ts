import type { AdminStoryRow, AdminStoryStatus } from '@/data/admin-stories';
import { parseAdminCreatedAtMs } from '@/data/admin-stories';
import type { PodcastEpisode } from '@/data/podcasts';
import {
  formatPodcastDate,
  resolvePodcastId,
} from '@/lib/mappers/podcast-to-ui';
import { firstString } from '@/lib/strings';
import type { PodcastApiItem } from '@/types/podcast';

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

function resolvePodcastAdminStatus(status?: string): AdminStoryStatus {
  const normalized = status?.trim().toLowerCase() ?? '';
  if (normalized === 'pending' || normalized === '3') return 'Pending';
  if (
    normalized === 'rejected' ||
    normalized === 'disapproved' ||
    normalized === '2'
  ) {
    return 'Rejected';
  }
  if (
    normalized === 'draft' ||
    normalized === 'inactive' ||
    normalized === '0'
  ) {
    return 'Draft';
  }
  return 'Published';
}

/** Map live podcast API item → management table row (same ids as detail routes). */
export function mapPodcastItemToAdminStoryRow(
  item: PodcastApiItem,
): AdminStoryRow | null {
  const id = resolvePodcastId(item);
  const title = firstString(item.title, item.post_title);
  if (!id || !title) return null;

  const category =
    item.categories?.[0]?.trim() ||
    item.tags?.[0]?.trim() ||
    '—';
  const createdBy = firstString(item.interviewer_name, 'MY Bharat Podcast');
  const dateRaw = firstString(
    item.publish_date,
    item.posted_date,
    item.date,
  );

  return {
    id,
    title,
    type: 'Podcast',
    category,
    createdBy,
    dateCreated: shortAdminDate(dateRaw),
    createdAtMs: parseAdminCreatedAtMs(dateRaw),
    status: resolvePodcastAdminStatus(item.status),
    views: item.views != null && String(item.views).trim()
      ? stripUnit(String(item.views))
      : '—',
    likes: item.likes != null && String(item.likes).trim()
      ? stripUnit(String(item.likes))
      : '—',
  };
}

/** Map browser/landing episode card → management table row. */
export function mapPodcastEpisodeToAdminStoryRow(
  episode: PodcastEpisode,
): AdminStoryRow {
  return {
    id: episode.id,
    title: episode.title,
    type: 'Podcast',
    category: episode.tags[0] ?? '—',
    createdBy: 'MY Bharat Podcast',
    dateCreated: shortAdminDate(episode.date),
    createdAtMs: parseAdminCreatedAtMs(episode.date),
    status: 'Published',
    views: stripUnit(episode.views),
    likes: stripUnit(episode.likes),
  };
}

export function mapPodcastItemsToAdminStoryRows(
  items: PodcastApiItem[],
): AdminStoryRow[] {
  return items
    .map(mapPodcastItemToAdminStoryRow)
    .filter((row): row is AdminStoryRow => row !== null);
}
