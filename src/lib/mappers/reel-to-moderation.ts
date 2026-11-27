import { buildModerationReviewHref } from '@/lib/api/moderation';
import { formatMasterName } from '@/lib/api/states-districts';
import type { LocationContext } from '@/lib/mappers/location-context';
import { parseMasterId } from '@/lib/mappers/location-context';
import type { ReelListItem } from '@/lib/api/reels';
import { resolveReelCategory } from '@/lib/mappers/reel-category';
import {
  longDescriptionToBodyParagraphs,
  unpackReelDescription,
} from '@/lib/mappers/reel-description';
import { parseTagNamesFromApi } from '@/lib/mappers/tag-fields';
import { repairMediaUrlMissingExtensionDot } from '@/lib/media/s3-file-name';
import { firstString } from '@/lib/strings';
import type { DetailPageContent } from '@/types/detail';
import type {
  ModerationQueue,
  ModerationSubmissionRow,
  ModerationUserType,
} from '@/types/moderation';

function shortModerationDate(raw?: string | null): string {
  if (!raw?.trim()) return '—';
  const parsed = new Date(raw.trim());
  if (Number.isNaN(parsed.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(parsed);
}

function formatCount(value: number | string | null | undefined): string {
  if (value === null || value === undefined) return '—';
  const text = String(value).trim();
  if (!text) return '—';
  return text.replace(/\s*(Views?|Likes?)\s*$/i, '').trim() || '—';
}

function guessUserType(name: string, creatorType?: string | null): ModerationUserType {
  const fromType = (creatorType ?? '').toLowerCase();
  if (fromType.includes('admin')) return 'Admin';
  if (fromType.includes('volunteer') || fromType.includes('partner')) {
    return 'Volunteer';
  }
  const lower = name.toLowerCase();
  if (lower.includes('admin')) return 'Admin';
  if (lower.includes('volunteer')) return 'Volunteer';
  return 'Youth';
}

function normalizeReelStatus(status?: string | null): string {
  return (status ?? '').trim().toUpperCase();
}

function queueFromReelStatus(
  status?: string | null,
): Extract<ModerationQueue, 'pending' | 'approved'> {
  const normalized = normalizeReelStatus(status);
  return normalized === 'PUBLISHED' || normalized === 'UNPUBLISHED'
    ? 'approved'
    : 'pending';
}

/** Human-readable reel status for moderation chrome. */
export function reelStatusDisplayLabel(status?: string | null): string {
  const normalized = normalizeReelStatus(status);
  if (normalized === 'PUBLISHED') return 'Approved';
  if (normalized === 'PENDING' || normalized === 'SCHEDULED') return 'Pending';
  if (normalized === 'REJECTED') return 'Rejected';
  if (normalized === 'UNPUBLISHED') return 'Unpublished';
  if (normalized === 'DRAFT') return 'Draft';
  return 'Pending';
}

/** Resolve reel state/district labels from `state_code` / `district_code` (CDN master ids). */
export function resolveReelLocation(
  item: ReelListItem,
  locationContext?: Partial<LocationContext>,
): { state: string; district: string } {
  const stateId = parseMasterId(item.state_code);
  const districtId = parseMasterId(item.district_code);
  const stateName = locationContext?.states?.find((s) => s.id === stateId)?.name;
  const districtName = locationContext?.districts?.find(
    (d) => d.id === districtId,
  )?.name;
  return {
    state:
      (stateName ? formatMasterName(stateName) : '') ||
      firstString(item.creator_location) ||
      'India',
    district: districtName ? formatMasterName(districtName) : '—',
  };
}

export function mapReelToModerationRow(
  item: ReelListItem,
  queueOverride?: Extract<ModerationQueue, 'pending' | 'approved'>,
  locationContext?: Partial<LocationContext>,
): ModerationSubmissionRow | null {
  const id = typeof item.id === 'string' ? item.id.trim() : '';
  const title = firstString(item.title);
  if (!id || !title) return null;

  const submittedBy =
    firstString(item.creator_name, item.created_by) || '—';
  const dateRaw = firstString(
    item.published_at,
    item.posted_at,
    item.created_at,
  );
  const status = typeof item.status === 'string' ? item.status : undefined;
  const queue = queueOverride ?? queueFromReelStatus(status);
  const statusDisplay = reelStatusDisplayLabel(status);
  const isPublished = statusDisplay === 'Approved';
  const { state, district } = resolveReelLocation(item, locationContext);

  return {
    id: `reel-${id}`,
    sourceId: id,
    title,
    contentType: 'reel',
    typeLabel: 'Reel',
    submittedBy,
    userType: guessUserType(
      submittedBy,
      typeof item.creator_type === 'string' ? item.creator_type : undefined,
    ),
    state,
    district,
    dateLabel: dateRaw ? shortModerationDate(dateRaw) : '—',
    dateIso: dateRaw || undefined,
    queue,
    published: isPublished,
    statusDisplay,
    reviewHref: buildModerationReviewHref('reel', id),
    views: isPublished ? formatCount(item.view_count) : '—',
    likes: isPublished ? formatCount(item.like_count) : '—',
  };
}

export function mapReelsToModerationRows(
  items: ReelListItem[],
  queueOverride?: Extract<ModerationQueue, 'pending' | 'approved'>,
  locationContext?: Partial<LocationContext>,
): ModerationSubmissionRow[] {
  return items
    .map((item) => mapReelToModerationRow(item, queueOverride, locationContext))
    .filter((row): row is ModerationSubmissionRow => row != null);
}

/**
 * Map a reel API item → detail preview for moderation review.
 * Uses podcast detail chrome so moderators can play `video_url`.
 */
export function mapReelItemToDetailContent(
  item: ReelListItem,
): DetailPageContent | null {
  const id = typeof item.id === 'string' ? item.id.trim() : '';
  const title = firstString(item.title);
  if (!id || !title) return null;

  const { shortDescription, longDescription } = unpackReelDescription(
    typeof item.description === 'string' ? item.description : undefined,
    typeof item.long_description === 'string' ? item.long_description : undefined,
  );
  const description = shortDescription || title;
  const longLooksHtml = /<[a-z][\s\S]*>/i.test(longDescription);
  const aboutParagraphs = longLooksHtml
    ? []
    : longDescriptionToBodyParagraphs(longDescription);
  const category = resolveReelCategory(item);
  const tagNames = parseTagNamesFromApi({
    tag_name: typeof item.tag_name === 'string' ? item.tag_name : undefined,
    tags: item.tags ?? undefined,
  });
  const tag = category || tagNames[0] || 'Reel';
  const imageSrc = repairMediaUrlMissingExtensionDot(
    firstString(
      item.thumbnail_url,
      item.creator_profile_image_url,
      item.creator_image_url,
    ),
  );
  const videoUrl = firstString(item.video_url);
  const dateRaw = firstString(
    item.published_at,
    item.posted_at,
    item.created_at,
  );
  const author = firstString(item.creator_name, item.created_by) || 'MY Bharat';
  const location = firstString(item.creator_location) || 'India';
  const videoSource = String(item.video_source ?? '').toUpperCase();
  const videoType =
    videoSource === 'URL' && videoUrl && !/\.(mp4|mov|webm|m4v|ogg)(\?|$)/i.test(videoUrl)
      ? 'link'
      : 'file';

  return {
    id,
    type: 'podcast',
    typeLabel: 'Reel',
    tag,
    tags: tagNames.length > 0 ? tagNames : tag ? [tag] : undefined,
    title,
    description,
    // About This Reel = long description; fall back to short when long is empty.
    body:
      aboutParagraphs.length > 0
        ? aboutParagraphs
        : longLooksHtml
          ? []
          : [description],
    bodyHtml: longLooksHtml ? longDescription : undefined,
    author,
    location,
    date: dateRaw ? shortModerationDate(dateRaw) : '—',
    likes: formatCount(item.like_count),
    views: formatCount(item.view_count),
    imageSrc: imageSrc || '',
    imageAlt: title,
    heroMediaType: 'video',
    relatedIds: [],
    videoSrc: videoUrl || undefined,
    videoType: videoUrl ? videoType : undefined,
    status: typeof item.status === 'string' ? item.status : undefined,
  };
}

/** Map a reel API item → public `/moments/[id]` detail content. */
export function mapReelItemToMomentDetailContent(
  item: ReelListItem,
): DetailPageContent | null {
  const base = mapReelItemToDetailContent(item);
  if (!base) return null;
  return {
    ...base,
    type: 'moment',
    typeLabel: 'Reel',
    heroMediaType: 'reel',
    enableReelEngagement: true,
  };
}
