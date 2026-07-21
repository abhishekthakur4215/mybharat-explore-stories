import {
  PODCAST_CDN_BASE,
  PODCAST_DESCRIPTION_MAX_LENGTH,
  PODCAST_FALLBACK_IMAGE,
  buildPodcastDetailHref,
  buildPodcastMediaUrl,
} from '@/lib/api/podcast-config';
import { stripHtml, truncateText } from '@/lib/mappers/blog-to-story';
import type { JourneyItem } from '@/data/journeys';
import type { PodcastEpisode } from '@/data/podcasts';
import type { PodcastApiGuest, PodcastApiItem } from '@/types/podcast';
import type { DetailPageContent, PodcastGuest } from '@/types/detail';

function firstString(...values: Array<string | number | undefined | null>): string {
  for (const value of values) {
    if (value === undefined || value === null) continue;
    const text = String(value).trim();
    if (text) return text;
  }
  return '';
}

export function resolvePodcastId(item: PodcastApiItem): string {
  return firstString(
    item.slug,
    item.post_name,
    item.encoded_id,
    item.podcast_key,
    item.podcast_id,
    item.post_id,
    item.id,
  );
}

export function formatPodcastDate(raw: string): string {
  if (!raw) return '';
  const cleaned = raw
    .replace(/^\s*Published:\s*/i, '')
    .replace(/\s*\|\s*\d{1,2}:\d{2}\s*(AM|PM)?\s*$/i, '')
    .trim();
  const normalized = cleaned.includes('T')
    ? cleaned
    : cleaned.replace(' ', 'T');
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) {
    // Already display-like: "15 July, 2026" or remaining text after strip
    return cleaned || raw;
  }

  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

function formatCount(value: string | number | undefined, unit: string): string {
  if (value === undefined || value === null || value === '') return '';
  const text = String(value).trim();
  if (!text) return '';
  if (new RegExp(unit, 'i').test(text)) return text;
  return `${text} ${unit}`;
}

function formatEpisode(item: PodcastApiItem, index: number): string {
  const raw = firstString(item.episode, item.episode_number);
  if (!raw) return `Ep ${index + 1}`;
  if (/^ep\b/i.test(raw)) return raw;
  return `Ep ${raw}`;
}

function mapGuest(guest: PodcastApiGuest): PodcastGuest | null {
  const name = guest.name?.trim();
  if (!name) return null;

  return {
    name,
    role: guest.designation?.trim() || 'Guest',
    location: guest.location?.trim() || undefined,
    imageSrc: buildPodcastMediaUrl(guest.thumb ?? '', PODCAST_FALLBACK_IMAGE),
    imageAlt: name,
  };
}

/** YouTube id from watch/embed/shorts URLs, thumbnails, or bare 11-char ids. */
export function extractYouTubeVideoId(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;

  if (/^[\w-]{11}$/.test(value)) return value;

  const thumbMatch = value.match(
    /(?:img\.youtube\.com|i\.ytimg\.com)\/vi\/([^/?#]+)/i,
  );
  if (thumbMatch?.[1]) return thumbMatch[1];

  try {
    const parsed = new URL(value);
    const host = parsed.hostname.replace(/^www\./, '');

    if (host === 'youtu.be') {
      return parsed.pathname.split('/').filter(Boolean)[0] || null;
    }

    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
      const fromQuery = parsed.searchParams.get('v');
      if (fromQuery) return fromQuery;

      const parts = parsed.pathname.split('/').filter(Boolean);
      if (
        parts.length >= 2 &&
        ['embed', 'shorts', 'live', 'v'].includes(parts[0])
      ) {
        return parts[1] || null;
      }
    }
  } catch {
    return null;
  }

  return null;
}

function buildPodcastVideoUrl(path: string): string {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${PODCAST_CDN_BASE}${normalized}`;
}

/**
 * Resolve playable video URL from API fields.
 * SEO detail often omits `video_link` but still ships a YouTube thumbnail —
 * recover the video id from that thumbnail so the detail player can embed.
 */
export function resolvePodcastVideo(item: PodcastApiItem): {
  videoSrc?: string;
  videoType?: 'link' | 'file';
} {
  const videoTypeRaw = item.video_type?.trim().toLowerCase();
  const raw =
    videoTypeRaw === 'file'
      ? firstString(item.video_file, item.video_link)
      : firstString(item.video_link, item.video_file);

  if (raw) {
    const isFile =
      videoTypeRaw === 'file' || /\.(mp4|webm|ogg)(\?|$)/i.test(raw);
    if (isFile) {
      return { videoSrc: buildPodcastVideoUrl(raw), videoType: 'file' };
    }

    const youtubeId = extractYouTubeVideoId(raw);
    if (youtubeId) {
      return {
        videoSrc: raw.startsWith('http')
          ? raw
          : `https://www.youtube.com/watch?v=${youtubeId}`,
        videoType: 'link',
      };
    }

    return { videoSrc: raw, videoType: 'link' };
  }

  const fromThumb = extractYouTubeVideoId(
    firstString(item.thumbnail, item.featured_image, item.image),
  );
  if (fromThumb) {
    return {
      videoSrc: `https://www.youtube.com/watch?v=${fromThumb}`,
      videoType: 'link',
    };
  }

  return {};
}

export function mapPodcastItemToEpisode(
  item: PodcastApiItem,
  index = 0,
): PodcastEpisode | null {
  const id = resolvePodcastId(item);
  const title = firstString(item.title, item.post_title);
  if (!id || !title) return null;

  const descriptionHtml = firstString(
    item.description,
    item.excerpt,
    item.post_content,
    item.content,
  );
  const plain = truncateText(
    stripHtml(descriptionHtml),
    PODCAST_DESCRIPTION_MAX_LENGTH,
  );

  const likes = formatCount(item.likes, 'Likes');
  const duration = item.duration?.trim()
    ? /watch/i.test(item.duration)
      ? item.duration.trim()
      : `${item.duration.trim()} Watch`
    : '';

  return {
    id,
    episode: formatEpisode(item, index),
    tags: item.tags?.length
      ? item.tags
      : item.categories?.length
        ? item.categories
        : [],
    title,
    description: plain,
    summaryTitle: title,
    duration,
    likes: likes || '',
    views: formatCount(item.views, 'Views') || '',
    date: formatPodcastDate(
      firstString(item.publish_date, item.posted_date, item.date),
    ),
    imageSrc: buildPodcastMediaUrl(
      firstString(item.thumbnail, item.featured_image, item.image),
      PODCAST_FALLBACK_IMAGE,
    ),
    imageAlt: title,
    href: buildPodcastDetailHref(id),
  };
}

export function mapPodcastItemsToEpisodes(
  items: PodcastApiItem[],
): PodcastEpisode[] {
  return items
    .map((item, index) => mapPodcastItemToEpisode(item, index))
    .filter((item): item is PodcastEpisode => item !== null);
}

/** Map carousel episode → Journeys tab list row (same live source). */
export function podcastEpisodeToJourneyItem(
  episode: PodcastEpisode,
): JourneyItem {
  return {
    id: episode.id,
    tags: episode.tags,
    title: episode.title,
    description: episode.description,
    author: 'MY Bharat Podcast',
    location: 'India',
    date: episode.date,
    likes: episode.likes,
    views: episode.views,
    duration: episode.duration,
    imageSrc: episode.imageSrc,
    imageAlt: episode.imageAlt,
    href: episode.href ?? buildPodcastDetailHref(episode.id),
  };
}

export function podcastEpisodesToJourneyItems(
  episodes: PodcastEpisode[],
): JourneyItem[] {
  return episodes.map(podcastEpisodeToJourneyItem);
}

export function mapPodcastItemToDetailContent(
  item: PodcastApiItem,
  relatedIds: string[] = [],
  relatedItems: DetailPageContent[] = [],
): DetailPageContent | null {
  const id = resolvePodcastId(item);
  const title = firstString(item.title, item.post_title);
  if (!id || !title) return null;

  const descriptionHtml = firstString(
    item.description,
    item.post_content,
    item.content,
    item.excerpt,
  );
  const plainDescription = truncateText(stripHtml(descriptionHtml), 220);
  const body = stripHtml(descriptionHtml)
    .split(/\n+/)
    .map((part) => part.trim())
    .filter(Boolean);
  const paragraphs = body.length
    ? body
    : plainDescription
      ? [plainDescription]
      : [title];

  const { videoSrc, videoType } = resolvePodcastVideo(item);

  const guests = (item.guests ?? [])
    .map(mapGuest)
    .filter((guest): guest is PodcastGuest => guest !== null);

  const author = firstString(item.interviewer_name, 'MY Bharat Podcast');
  const date = formatPodcastDate(
    firstString(item.publish_date, item.posted_date, item.date),
  );

  return {
    id,
    type: 'podcast',
    tag: 'Podcast',
    tags: item.tags?.length ? item.tags : item.categories,
    title,
    description: plainDescription || title,
    summaryTitle: title,
    body: paragraphs,
    author,
    location: item.interviewer_designation?.trim() || 'India',
    date,
    likes: formatCount(item.likes, 'Likes') || '',
    views: formatCount(item.views, 'Views') || undefined,
    duration: item.duration?.trim() || undefined,
    episode: formatEpisode(item, 0),
    guests: guests.length ? guests : undefined,
    imageSrc: buildPodcastMediaUrl(
      firstString(item.thumbnail, item.featured_image, item.image),
      PODCAST_FALLBACK_IMAGE,
    ),
    imageAlt: title,
    heroMediaType: 'video',
    relatedIds,
    relatedItems: relatedItems.length ? relatedItems : undefined,
    videoType,
    videoSrc,
  };
}
