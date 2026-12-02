import type { AdminStoryRow, AdminStoryStatus } from '@/data/admin-stories';
import { parseAdminCreatedAtMs } from '@/data/admin-stories';
import type { WrittenStoryCategoryTagsMap } from '@/data/written-story-form';
import type { ReelListItem, ReelStatus } from '@/lib/api/reels';
import { resolveReelCategory } from '@/lib/mappers/reel-category';
import { firstString } from '@/lib/strings';

function shortAdminDate(raw?: string | null): string {
  if (!raw?.trim()) return '—';
  const parsed = new Date(raw.trim());
  if (Number.isNaN(parsed.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(parsed);
}

function formatCount(value: number | string | null | undefined): string {
  if (value === null || value === undefined) return '—';
  const text = String(value).trim();
  if (!text) return '—';
  return text.replace(/\s*(Views?|Likes?)\s*$/i, '').trim() || '—';
}

/** My Stories status filter label → `/fetch-reels` statuses (inverse of mapReelStatusToAdmin). */
const ADMIN_TO_REEL_STATUSES: Record<AdminStoryStatus, readonly ReelStatus[]> = {
  Published: ['PUBLISHED'],
  Unpublished: ['UNPUBLISHED'],
  Pending: ['PENDING', 'SCHEDULED'],
  Rejected: ['REJECTED'],
  Draft: ['DRAFT'],
};

/** Empty result means "no status filter" (All / nothing selected). */
export function adminStatusesToReelStatuses(
  statuses: readonly string[],
): ReelStatus[] {
  const out = new Set<ReelStatus>();
  for (const label of statuses) {
    const mapped = ADMIN_TO_REEL_STATUSES[label as AdminStoryStatus];
    if (mapped) mapped.forEach((status) => out.add(status));
  }
  return [...out];
}

export function mapReelStatusToAdmin(  status: string | null | undefined,
): AdminStoryStatus {
  const normalized = (status ?? '').trim().toUpperCase();
  if (normalized === 'PUBLISHED') return 'Published';
  if (normalized === 'UNPUBLISHED') return 'Unpublished';
  if (normalized === 'PENDING' || normalized === 'SCHEDULED') return 'Pending';
  if (normalized === 'REJECTED') return 'Rejected';
  if (normalized === 'DRAFT') return 'Draft';
  return 'Draft';
}

/** Map fetch-reels API item → My Stories table row. */
export function mapReelItemToAdminStoryRow(
  item: ReelListItem,
  options?: {
    createdByFallback?: string;
    categoryTagsMap?: WrittenStoryCategoryTagsMap;
  },
): AdminStoryRow | null {
  const id = typeof item.id === 'string' ? item.id.trim() : '';
  const title = firstString(item.title);
  if (!id || !title) return null;

  const dateRaw = firstString(
    item.published_at,
    item.posted_at,
    item.created_at,
  );
  const status = mapReelStatusToAdmin(
    typeof item.status === 'string' ? item.status : undefined,
  );
  const isPublished = status === 'Published';

  return {
    id,
    title,
    type: 'Reel',
    category: resolveReelCategory(item, options?.categoryTagsMap) || '—',
    createdBy:
      firstString(
        item.creator_name,
        item.created_by,
        options?.createdByFallback,
      ) || '—',
    dateCreated: shortAdminDate(dateRaw),
    createdAtMs: parseAdminCreatedAtMs(dateRaw),
    status,
    views: isPublished ? formatCount(item.view_count) : '—',
    likes: isPublished ? formatCount(item.like_count) : '—',
  };
}

export function mapReelItemsToAdminStoryRows(
  items: ReelListItem[],
  options?: {
    createdByFallback?: string;
    categoryTagsMap?: WrittenStoryCategoryTagsMap;
  },
): AdminStoryRow[] {
  const rows: AdminStoryRow[] = [];
  for (const item of items) {
    const row = mapReelItemToAdminStoryRow(item, options);
    if (row) rows.push(row);
  }
  return rows;
}
