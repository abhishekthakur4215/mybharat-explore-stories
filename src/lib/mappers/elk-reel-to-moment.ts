import type { CommunityMoment } from '@/data/moments';

export type ElkReelSource = Record<string, unknown>;

function optNum(value: unknown): number | null {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function firstString(...values: unknown[]): string {
  for (const value of values) {
    if (value == null) continue;
    const text = String(value).trim();
    if (text) return text;
  }
  return '';
}

function formatCount(value: unknown): string {
  const n = optNum(value);
  if (n == null || n < 0) return '0';
  if (n >= 1_000_000) {
    return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (n >= 1000) {
    return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return String(Math.round(n));
}

function formatDuration(value: unknown): string {
  const sec = optNum(value);
  if (sec == null || sec <= 0) return '';
  if (sec < 60) return `${Math.round(sec)}s`;
  const minutes = Math.floor(sec / 60);
  const rem = Math.round(sec % 60);
  return rem > 0 ? `${minutes}m ${rem}s` : `${minutes}m`;
}

function formatReelDate(raw: string): string | undefined {
  if (!raw.trim()) return undefined;
  const parsed = new Date(raw.trim());
  if (Number.isNaN(parsed.getTime())) return raw.trim();
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(parsed);
}

function asStringList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof value === 'string') {
    return value
      .split(/[,|]/)
      .map((part) => part.trim())
      .filter(Boolean);
  }
  return [];
}

/** Map ELK `/reels_list` `_source` (or flat row) → Moments / Journeys reel card. */
export function mapElkReelSourceToCommunityMoment(
  raw: ElkReelSource,
): CommunityMoment | null {
  const id = firstString(raw.id, raw.reel_id, raw.uuid);
  const title = firstString(raw.title, raw.reel_title);
  if (!id || !title) return null;

  const tags = asStringList(raw.tags ?? raw.tag_name ?? raw.tag_names);
  const category = firstString(raw.category_name, raw.category, tags[0]);
  const state = firstString(raw.creator_state, raw.state, raw.creator_location);
  const district = firstString(raw.creator_district, raw.district);
  const location =
    [district, state].filter(Boolean).join(', ') ||
    firstString(raw.creator_location, raw.location) ||
    'India';
  // Use the URL exactly as stored: dot-less keys like `…/reels/x_123png` are real objects.
  const imageSrc = firstString(
    raw.thumbnail_url,
    raw.thumbnail,
    raw.cover_image,
    raw.image_url,
  );
  const dateRaw = firstString(
    raw.published_at,
    raw.posted_at,
    raw.publish_at,
    raw.created_at,
  );

  return {
    id,
    tag: category || 'Reel',
    tags: tags.length > 0 ? tags : category ? [category] : undefined,
    title,
    description: firstString(raw.description, raw.reel_description) || undefined,
    author: firstString(raw.creator_name, raw.author_name, raw.author) || 'MY Bharat',
    location,
    date: formatReelDate(dateRaw),
    likes: formatCount(raw.like_count ?? raw.likes),
    views: formatCount(raw.view_count ?? raw.views),
    duration: formatDuration(raw.duration_sec ?? raw.duration) || '0s',
    imageSrc: imageSrc || '/images/journeys/reel-1.jpg',
    imageAlt: title,
    videoSrc: firstString(raw.video_url, raw.video, raw.youtube_url) || undefined,
  };
}
