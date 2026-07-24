/**
 * Join featured placements with blog/podcast microservices for UI cards.
 */
import { FEATURED_ACTIVE_LIMIT_PER_TYPE } from '@/lib/api/featured-config';
import { getPublishedBlogs } from '@/lib/api/blogs';
import { buildModerationReviewHref } from '@/lib/api/moderation-config';
import { getPodcastApiItems } from '@/lib/api/podcasts';
import { mapBlogItemToCard } from '@/lib/mappers/blog-to-story';
import { mapBlogToModerationRow } from '@/lib/mappers/blog-to-moderation';
import {
  mapPodcastItemToEpisode,
  resolvePodcastId,
} from '@/lib/mappers/podcast-to-ui';
import { mapPodcastToModerationRow } from '@/lib/mappers/podcast-to-moderation';
import type { BlogStoryCard } from '@/types/blog';
import type { PodcastEpisode } from '@/data/podcasts';
import type { FeaturedContent, FeaturedContentType } from '@/types/featured';
import type {
  ModerationContentType,
  ModerationFeaturedItem,
} from '@/types/moderation';
import type { BlogApiItem } from '@/types/blog';
import type { PodcastApiItem } from '@/types/podcast';

/** Moderation UI `written` ↔ API `blog`; articles and podcasts pass through. */
export function moderationContentTypeToFeatured(
  contentType: ModerationContentType,
): FeaturedContentType | null {
  if (contentType === 'written') return 'blog';
  if (contentType === 'article') return 'article';
  if (contentType === 'podcast') return 'podcast';
  return null;
}

export function featuredContentTypeToModeration(
  contentType: FeaturedContentType,
): ModerationContentType | null {
  if (contentType === 'blog') return 'written';
  if (contentType === 'article') return 'article';
  if (contentType === 'podcast') return 'podcast';
  return null;
}

export function parseFeaturedContentId(sourceId: string): number | null {
  const n = Number(sourceId);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.trunc(n);
}

function podcastNumericIds(item: PodcastApiItem): number[] {
  const ids = [item.podcast_id, item.post_id, item.id]
    .map((value) => {
      if (value === undefined || value === null || value === '') return null;
      const n = Number(value);
      return Number.isFinite(n) && n > 0 ? Math.trunc(n) : null;
    })
    .filter((value): value is number => value !== null);
  return [...new Set(ids)];
}

export function findPodcastByContentId(
  items: PodcastApiItem[],
  contentId: number,
): PodcastApiItem | null {
  const byNumeric = items.find((item) =>
    podcastNumericIds(item).includes(contentId),
  );
  if (byNumeric) return byNumeric;

  const asString = String(contentId);
  return (
    items.find((item) => resolvePodcastId(item) === asString) ?? null
  );
}

export function findBlogByContentId(
  blogs: BlogApiItem[],
  contentId: number,
): BlogApiItem | null {
  return blogs.find((item) => item.blog_id === contentId) ?? null;
}

function sortByPosition(a: FeaturedContent, b: FeaturedContent): number {
  return a.position - b.position;
}

/** Hydrate featured blog placements into landing cards (position order). */
export async function hydrateFeaturedBlogCards(
  placements: FeaturedContent[],
): Promise<BlogStoryCard[]> {
  const blogPlacements = placements
    .filter((item) => item.content_type === 'blog')
    .sort(sortByPosition);

  if (blogPlacements.length === 0) return [];

  let blogs: BlogApiItem[] = [];
  try {
    blogs = await getPublishedBlogs();
  } catch (error) {
    console.error('[featured] Failed to load blogs for hydration:', error);
    return [];
  }

  const cards: BlogStoryCard[] = [];
  for (const placement of blogPlacements) {
    const blog = findBlogByContentId(blogs, placement.content_id);
    if (!blog) continue;
    const card = mapBlogItemToCard(blog);
    if (card) cards.push(card);
  }
  return cards;
}

/** Hydrate featured podcast placements into episode cards (position order). */
export async function hydrateFeaturedPodcastEpisodes(
  placements: FeaturedContent[],
): Promise<PodcastEpisode[]> {
  const podcastPlacements = placements
    .filter((item) => item.content_type === 'podcast')
    .sort(sortByPosition);

  if (podcastPlacements.length === 0) return [];

  let items: PodcastApiItem[] = [];
  try {
    items = await getPodcastApiItems();
  } catch (error) {
    console.error('[featured] Failed to load podcasts for hydration:', error);
    return [];
  }

  const episodes: PodcastEpisode[] = [];
  for (const [index, placement] of podcastPlacements.entries()) {
    const podcast = findPodcastByContentId(items, placement.content_id);
    if (!podcast) continue;
    const episode = mapPodcastItemToEpisode(podcast, index);
    if (episode) episodes.push(episode);
  }
  return episodes;
}

/**
 * Map placement rows to moderation featured table rows with hydrated titles.
 * Skips `article` and placements whose source content is missing.
 */
export async function hydrateModerationFeaturedItems(
  placements: FeaturedContent[],
): Promise<ModerationFeaturedItem[]> {
  const usable = placements
    .filter(
      (item) =>
        item.content_type === 'blog' || item.content_type === 'podcast',
    )
    .sort(sortByPosition);

  if (usable.length === 0) return [];

  const [blogs, podcasts] = await Promise.all([
    getPublishedBlogs().catch(() => [] as BlogApiItem[]),
    getPodcastApiItems().catch(() => [] as PodcastApiItem[]),
  ]);

  const items: ModerationFeaturedItem[] = [];

  for (const placement of usable) {
    if (placement.content_type === 'blog') {
      const blog = findBlogByContentId(blogs, placement.content_id);
      if (!blog) continue;
      const row = mapBlogToModerationRow(blog, 'approved');
      if (!row) continue;
      items.push({
        id: row.id,
        featuredRecordId: placement.id,
        contentId: placement.content_id,
        title: row.title,
        contentType: 'written',
        typeLabel: row.typeLabel,
        submittedBy: row.submittedBy,
        position: placement.position,
        reviewHref: row.reviewHref,
        userType: row.userType,
        state: row.state,
        district: row.district,
        dateIso: row.dateIso,
        dateLabel: row.dateLabel,
      });
      continue;
    }

    const podcast = findPodcastByContentId(podcasts, placement.content_id);
    if (!podcast) continue;
    const row = mapPodcastToModerationRow(podcast);
    if (!row) continue;
    const id = resolvePodcastId(podcast);
    items.push({
      id: row.id,
      featuredRecordId: placement.id,
      contentId: placement.content_id,
      title: row.title,
      contentType: 'podcast',
      typeLabel: row.typeLabel,
      submittedBy: row.submittedBy,
      position: placement.position,
      reviewHref: buildModerationReviewHref('podcast', id),
      userType: row.userType,
      state: row.state,
      district: row.district,
      dateIso: row.dateIso,
      dateLabel: row.dateLabel,
    });
  }

  return items.map((item, index) => ({
    ...item,
    position: index + 1,
  }));
}

export { FEATURED_ACTIVE_LIMIT_PER_TYPE };
