import {
  PODCAST_CDN_BASE,
  PODCAST_DESCRIPTION_MAX_LENGTH,
  PODCAST_FALLBACK_IMAGE,
  buildPodcastDetailHref,
  buildPodcastMediaUrl,
  extractTagsFromDescription,
} from '@/lib/api/podcast-config';
import { stripHtml, truncateText } from '@/lib/mappers/blog-to-story';
import { firstString } from '@/lib/strings';
import type { JourneyItem } from '@/data/journeys';
import type { PodcastEpisode } from '@/data/podcasts';
import type { PodcastApiGuest, PodcastApiItem } from '@/types/podcast';
import type { DetailPageContent, PodcastGuest } from '@/types/detail';

export function resolvePodcastId(item: PodcastApiItem): string {
  return firstString(
    item.encoded_id,
    item.podcast_key,
    item.slug,
    item.post_name,
    item.podcast_id,
    item.post_id,
    item.id,
  );
}

/** Stable numeric WP post id when present (preferred for Submission ID display). */
export function resolvePodcastNumericId(item: PodcastApiItem): string {
  for (const value of [item.post_id, item.podcast_id, item.id]) {
    if (value === undefined || value === null || value === '') continue;
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
      return String(Math.trunc(value));
    }
    const text = String(value).trim();
    if (/^\d+$/.test(text) && Number(text) > 0) return text;
  }
  return '';
}

/** True when URL is an auto YouTube poster (not the uploaded podcast cover). */
export function isYouTubeThumbnailUrl(url: string): boolean {
  return /img\.youtube\.com|i\.ytimg\.com/i.test(url.trim());
}

/**
 * Prefer uploaded CDN/custom covers over YouTube auto-thumbnails.
 * Public SEO often returns YouTube `sddefault` even when a custom thumb exists.
 */
export function preferPodcastThumbnail(
  ...candidates: Array<string | null | undefined>
): string {
  const urls = candidates
    .map((value) => String(value ?? '').trim())
    .filter(Boolean);
  return urls.find((url) => !isYouTubeThumbnailUrl(url)) || urls[0] || '';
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

export function resolvePodcastPublishDateRaw(item: PodcastApiItem): string {
  return firstString(
    item.publish_date,
    item.posted_date,
    item.post_date,
    item.published_date,
    item.published_at,
    item.date,
  );
}

function formatInterviewerAuthor(item: PodcastApiItem): string {
  // interviewer_designation is reused as category stash for list APIs — never
  // append it to the public author label.
  return item.interviewer_name?.trim() || 'MY Bharat Podcast';
}

function formatCount(value: string | number | undefined, unit: string): string {
  if (value === undefined || value === null || value === '') return '';
  const text = String(value).trim();
  if (!text) return '';
  if (new RegExp(unit, 'i').test(text)) return text;
  return `${text} ${unit}`;
}

function formatEpisodeLabel(
  item: PodcastApiItem,
  fallbackIndex?: number,
): string | undefined {
  const raw = firstString(item.episode, item.episode_number);
  if (raw) {
    if (/^ep\b/i.test(raw)) return raw;
    return `Ep ${raw}`;
  }
  if (fallbackIndex === undefined) return undefined;
  return `Ep ${fallbackIndex + 1}`;
}

function normalizePlainText(value: string): string {
  return value.replace(/\s+/g, ' ').trim().toLowerCase();
}

function isPodcastToggleOn(value: unknown): boolean {
  return value === true || value === 1 || value === '1';
}

function isPodcastToggleExplicitlyOff(value: unknown): boolean {
  return value === false || value === 0 || value === '0';
}

const PODCAST_CATEGORY_MARKER_RE = /<!--\s*ss-category:([\s\S]*?)-->/i;

function uniqueCategoryLabels(values: Array<string | undefined | null>): string[] {
  const seen = new Set<string>();
  const labels: string[] = [];
  for (const raw of values) {
    const label = stripHtml(raw ?? '').trim();
    if (!label) continue;
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    labels.push(label);
  }
  return labels;
}

/**
 * Same labels the podcast detail page shows (and Journeys filters use).
 * Prefer WP/SEO `tags` (e.g. Podcast | Informative Discussion | Youth & Opportunities),
 * then taxonomy, save-time marker, pipe-prefixed description, designation stash.
 */
export function resolvePodcastCategoryTags(item: PodcastApiItem): string[] {
  const fromTags = uniqueCategoryLabels(item.tags ?? []);
  if (fromTags.length) return fromTags;

  const fromCategories = uniqueCategoryLabels(item.categories ?? []);
  if (fromCategories.length) return fromCategories;

  const html = firstString(
    item.description,
    item.post_content,
    item.content,
    item.excerpt,
  );
  const fromMarker = uniqueCategoryLabels([
    html.match(PODCAST_CATEGORY_MARKER_RE)?.[1],
  ]);
  if (fromMarker.length) return fromMarker;

  const fromPipes = uniqueCategoryLabels(
    extractTagsFromDescription(stripHtml(html)).tags,
  );
  if (fromPipes.length) return fromPipes;

  // list-podcasts often omits categories and stashes the label here
  return uniqueCategoryLabels([item.interviewer_designation]);
}

/**
 * Form saves stash creator/category in interviewer_* with toggle=0 (hide).
 * Legacy WP payloads omit the toggle — show interviewer when a name exists.
 */
function shouldShowInterviewer(item: PodcastApiItem): boolean {
  const name = item.interviewer_name?.trim();
  if (!name) return false;
  if (isPodcastToggleExplicitlyOff(item.interviewer_toggle)) return false;
  if (
    item.interviewer_toggle === undefined ||
    item.interviewer_toggle === null ||
    item.interviewer_toggle === ''
  ) {
    return true;
  }
  return isPodcastToggleOn(item.interviewer_toggle);
}

function htmlToPlainParagraphs(html: string): string[] {
  const normalized = html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<\/div>/gi, '\n')
    .replace(/<\/h[1-6]>/gi, '\n');
  return normalized
    .split(/\n+/)
    .map((part) => stripHtml(part).trim())
    .filter(Boolean);
}

function resolvePodcastDescriptions(item: PodcastApiItem): {
  shortDescription: string;
  bodyParagraphs: string[];
} {
  const fullHtml = firstString(
    item.post_content,
    item.content,
    item.description,
  );
  // Strip category marker before any split — keep raw newlines (stripHtml collapses them).
  const fullHtmlClean = fullHtml
    .replace(/<!--\s*ss-category:[\s\S]*?-->/gi, '')
    .trim();

  let shortDescription = stripHtml(
    firstString(item.short_description, item.shortDescription, item.excerpt),
  ).trim();
  let bodySource = fullHtmlClean;

  // Canonical save format: short plain text + "\n\n" + about HTML.
  if (fullHtmlClean.includes('\n\n')) {
    const [first, ...rest] = fullHtmlClean.split(/\n\n+/);
    const firstPlain = stripHtml(first).trim();
    const restHtml = rest.join('\n\n').trim();
    if (restHtml && firstPlain.length > 0 && firstPlain.length <= 350) {
      if (!shortDescription) shortDescription = firstPlain;
      bodySource = restHtml;
    }
  } else if (!shortDescription && fullHtmlClean) {
    const paragraphs = htmlToPlainParagraphs(fullHtmlClean);
    if (paragraphs.length >= 2 && paragraphs[0].length <= 350) {
      shortDescription = paragraphs[0];
      bodySource = paragraphs.slice(1).join('\n');
    }
  } else if (shortDescription && fullHtmlClean) {
    // short_description field set, but description is a single blob that starts with it.
    const shortNorm = normalizePlainText(shortDescription);
    const fullPlain = stripHtml(fullHtmlClean);
    if (normalizePlainText(fullPlain).startsWith(shortNorm)) {
      const withoutShort = fullHtmlClean
        .replace(shortDescription, '')
        .replace(/^\s*\n+/, '')
        .trim();
      if (
        withoutShort &&
        normalizePlainText(stripHtml(withoutShort)) !== shortNorm
      ) {
        bodySource = withoutShort;
      }
    }
  }

  let bodyParagraphs = htmlToPlainParagraphs(bodySource);
  if (bodyParagraphs.length === 0 && bodySource.trim()) {
    const plain = stripHtml(bodySource).trim();
    if (plain) bodyParagraphs = [plain];
  }

  const bodyPlain = bodyParagraphs.join(' ');
  if (
    shortDescription &&
    bodyPlain &&
    normalizePlainText(shortDescription) === normalizePlainText(bodyPlain)
  ) {
    // Single blurb — keep it under About The Episode, not the hero teaser.
    shortDescription = '';
  }

  return { shortDescription, bodyParagraphs };
}

function mapGuest(guest: PodcastApiGuest): PodcastGuest | null {
  const name = guest.name?.trim();
  if (!name) return null;

  const designation = guest.designation?.trim();
  const intro = guest.intro?.trim();
  const location = guest.location?.trim();
  const roleParts = [designation, intro].filter(Boolean);
  const thumb = guest.thumb?.trim();

  return {
    name,
    role: roleParts.length ? roleParts.join(', ') : 'Guest',
    location:
      location && location !== designation && location !== intro
        ? location
        : undefined,
    imageSrc: thumb ? buildPodcastMediaUrl(thumb) : undefined,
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
  _index = 0,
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
    episode: formatEpisodeLabel(item) ?? '',
    tags: resolvePodcastCategoryTags(item),
    title,
    description: plain,
    summaryTitle: title,
    duration,
    likes: likes || '',
    views: formatCount(item.views, 'Views') || '',
    date: formatPodcastDate(resolvePodcastPublishDateRaw(item)),
    imageSrc: buildPodcastMediaUrl(
      preferPodcastThumbnail(item.thumbnail, item.featured_image, item.image),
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
    tag: episode.tags[0],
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

/** Featured episodes first, then the rest — deduped by id. */
export function mergePodcastEpisodes(
  featured: PodcastEpisode[],
  episodes: PodcastEpisode[],
): PodcastEpisode[] {
  const merged: PodcastEpisode[] = [];
  const seen = new Set<string>();

  for (const episode of [...featured, ...episodes]) {
    if (seen.has(episode.id)) continue;
    seen.add(episode.id);
    merged.push(episode);
  }

  return merged;
}

export function mapPodcastItemToDetailContent(
  item: PodcastApiItem,
  relatedIds: string[] = [],
  relatedItems: DetailPageContent[] = [],
): DetailPageContent | null {
  const id = resolvePodcastId(item);
  const title = firstString(item.title, item.post_title);
  if (!id || !title) return null;

  const { shortDescription, bodyParagraphs } = resolvePodcastDescriptions(item);
  const paragraphs = bodyParagraphs.length
    ? bodyParagraphs
    : shortDescription
      ? [shortDescription]
      : [title];

  const { videoSrc, videoType } = resolvePodcastVideo(item);

  const guests = (item.guests ?? [])
    .map(mapGuest)
    .filter((guest): guest is PodcastGuest => guest !== null);

  // interviewer_* is also used to stash creator/category for list APIs while
  // interviewer_toggle stays off — only hide when toggle is explicitly off.
  const interviewerName = item.interviewer_name?.trim();
  const interviewerThumb = firstString(
    item.interviewer_thumb,
    item.interviewer_image,
  );
  const interviewer: PodcastGuest | undefined = shouldShowInterviewer(item)
    ? {
        name: interviewerName!,
        role: item.interviewer_designation?.trim() || 'Interviewer',
        imageSrc: interviewerThumb
          ? buildPodcastMediaUrl(interviewerThumb)
          : undefined,
        imageAlt: interviewerName!,
      }
    : undefined;

  const author = formatInterviewerAuthor(item);
  const date = formatPodcastDate(resolvePodcastPublishDateRaw(item));
  const categoryTags = resolvePodcastCategoryTags(item);

  return {
    id,
    type: 'podcast',
    tag: categoryTags[0] || 'Podcast',
    tags: categoryTags.length ? categoryTags : undefined,
    title,
    description: shortDescription,
    summaryTitle: 'About The Episode',
    body: paragraphs,
    author,
    location: 'India',
    date,
    likes: formatCount(item.likes, 'Likes') || '',
    views: formatCount(item.views, 'Views') || undefined,
    duration: item.duration?.trim() || undefined,
    episode: formatEpisodeLabel(item),
    guests: guests.length ? guests : undefined,
    interviewer,
    imageSrc: buildPodcastMediaUrl(
      preferPodcastThumbnail(item.thumbnail, item.featured_image, item.image),
      PODCAST_FALLBACK_IMAGE,
    ),
    imageAlt: title,
    heroMediaType: 'video',
    relatedIds,
    relatedItems: relatedItems.length ? relatedItems : undefined,
    videoType,
    videoSrc,
    enablePodcastEngagement: Boolean(item.post_id ?? item.id),
    engagementPostId: item.post_id ?? item.id,
  };
}
