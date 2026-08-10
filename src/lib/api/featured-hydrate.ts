/**
 * Join featured placements with blog/podcast/article microservices for UI cards.
 */
import { FEATURED_ACTIVE_LIMIT_PER_TYPE } from '@/lib/api/featured-config';
import { getArticle, listArticles } from '@/lib/api/articles';
import { loadLocationContext } from '@/lib/mappers/location-context';
import { firstNonEmpty } from '@/lib/strings';
import { ARTICLE_MODERATION_STATUS } from '@/lib/mappers/article-to-moderation';
import { getPublishedBlogs } from '@/lib/api/blogs';
import { buildModerationReviewHref } from '@/lib/api/moderation-config';
import { getPodcastApiItems } from '@/lib/api/podcasts';
import { mapArticleToModerationRow, resolveArticleFeaturedId } from '@/lib/mappers/article-to-moderation';
import { mapArticleItemToCard } from '@/lib/mappers/article-to-story';
import { mapBlogItemToCard, formatBlogDate } from '@/lib/mappers/blog-to-story';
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
import type { ArticleApiItem } from '@/types/articles';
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

export function findArticleByContentId(
  articles: ArticleApiItem[],
  contentId: number,
): ArticleApiItem | null {
  return (
    articles.find((item) => {
      if (
        typeof item.article_id === 'number' &&
        item.article_id === contentId
      ) {
        return true;
      }
      if (typeof item.id === 'number' && item.id === contentId) return true;
      const parsed = Number(item.id);
      return Number.isFinite(parsed) && parsed === contentId;
    }) ?? null
  );
}

async function getPublishedArticles(
  token?: string,
  neededIds?: Set<number>,
): Promise<ArticleApiItem[]> {
  const all: ArticleApiItem[] = [];
  const foundIds = new Set<number>();
  let page = 1;
  let totalPages = 1;

  const stillNeedListScan = () =>
    !neededIds ||
    neededIds.size === 0 ||
    foundIds.size < neededIds.size;

  try {
    while (page <= totalPages && page <= 50 && stillNeedListScan()) {
      const result = await listArticles(
        {
          article_status: ARTICLE_MODERATION_STATUS.published,
          offset: 100,
          page,
        },
        { token },
      );
      all.push(...result.data);
      for (const article of result.data) {
        const featuredId = resolveArticleFeaturedId(article);
        if (featuredId != null) foundIds.add(featuredId);
      }
      totalPages = Math.max(1, result.meta.totalPages);
      if (result.data.length === 0) break;
      page += 1;
    }
    return all;
  } catch (error) {
    console.error('[featured] Failed to load articles for hydration:', error);
    return [];
  }
}

/** Fetch only the article rows needed for featured placements (parallel, capped). */
async function fetchArticlesByContentIds(
  contentIds: number[],
  token?: string,
): Promise<ArticleApiItem[]> {
  const unique = [...new Set(contentIds.filter((id) => Number.isFinite(id) && id > 0))];
  if (unique.length === 0) return [];

  const results = await Promise.all(
    unique.map(async (id) => {
      try {
        return await getArticle(id, { token });
      } catch {
        return null;
      }
    }),
  );

  return results.filter((item): item is ArticleApiItem => item != null);
}

async function resolveArticlesForPlacements(
  placements: FeaturedContent[],
  articles: ArticleApiItem[],
  token?: string,
): Promise<ArticleApiItem[]> {
  const articlePlacements = placements.filter(
    (item) => item.content_type === 'article',
  );
  if (articlePlacements.length === 0) return articles;

  const byContentId = new Map<number, ArticleApiItem>();
  for (const article of articles) {
    const featuredId = resolveArticleFeaturedId(article);
    if (featuredId != null) byContentId.set(featuredId, article);
  }

  const missingIds = articlePlacements
    .map((placement) => placement.content_id)
    .filter((id) => !byContentId.has(id));

  if (missingIds.length === 0) return articles;

  const fetched = await fetchArticlesByContentIds(missingIds, token);
  const resolved = [...articles];
  for (const article of fetched) {
    const featuredId = resolveArticleFeaturedId(article);
    if (featuredId != null && !byContentId.has(featuredId)) {
      resolved.push(article);
      byContentId.set(featuredId, article);
    }
  }

  return resolved;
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

/**
 * Hydrate Featured Youth Stories: blogs + articles in placement position order.
 * Podcasts are excluded (they use the separate podcasts strip).
 */
export async function hydrateFeaturedStoryCards(
  placements: FeaturedContent[],
  options?: { token?: string },
): Promise<BlogStoryCard[]> {
  const storyPlacements = placements
    .filter(
      (item) =>
        item.content_type === 'blog' || item.content_type === 'article',
    )
    .sort(sortByPosition);

  if (storyPlacements.length === 0) return [];

  const needsBlogs = storyPlacements.some((item) => item.content_type === 'blog');
  const needsArticles = storyPlacements.some(
    (item) => item.content_type === 'article',
  );
  const neededArticleIds = needsArticles
    ? new Set(
        storyPlacements
          .filter((item) => item.content_type === 'article')
          .map((item) => item.content_id),
      )
    : undefined;

  const [blogs, publishedArticles] = await Promise.all([
    needsBlogs
      ? getPublishedBlogs().catch((error) => {
          console.error('[featured] Failed to load blogs for hydration:', error);
          return [] as BlogApiItem[];
        })
      : Promise.resolve([] as BlogApiItem[]),
    needsArticles
      ? getPublishedArticles(options?.token, neededArticleIds)
      : Promise.resolve([] as ArticleApiItem[]),
  ]);

  const articles = needsArticles
    ? await resolveArticlesForPlacements(
        storyPlacements,
        publishedArticles,
        options?.token,
      )
    : [];

  const cards: BlogStoryCard[] = [];
  for (const placement of storyPlacements) {
    if (placement.content_type === 'blog') {
      const blog = findBlogByContentId(blogs, placement.content_id);
      if (!blog) continue;
      const card = mapBlogItemToCard(blog);
      if (card) cards.push(card);
      continue;
    }

    const article = findArticleByContentId(articles, placement.content_id);
    if (!article) continue;
    const card = mapArticleItemToCard({
      ...article,
      // Featured placement content_id is the canonical numeric id when list omits `id`.
      article_id: article.article_id ?? placement.content_id,
    });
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
 * Skips placements whose source content is missing.
 */
export async function hydrateModerationFeaturedItems(
  placements: FeaturedContent[],
  options?: { token?: string },
): Promise<ModerationFeaturedItem[]> {
  const usable = placements
    .filter(
      (item) =>
        item.content_type === 'blog' ||
        item.content_type === 'podcast' ||
        item.content_type === 'article',
    )
    .sort(sortByPosition);

  if (usable.length === 0) return [];

  const articleContentIds = usable
    .filter((item) => item.content_type === 'article')
    .map((item) => item.content_id);

  const [blogs, podcasts, articles] = await Promise.all([
    getPublishedBlogs().catch(() => [] as BlogApiItem[]),
    getPodcastApiItems().catch(() => [] as PodcastApiItem[]),
    articleContentIds.length > 0
      ? fetchArticlesByContentIds(articleContentIds, options?.token)
      : Promise.resolve([] as ArticleApiItem[]),
  ]);

  const articleLookups = articles.map((item) => ({
    stateName: firstNonEmpty(item.state_name, item.author_state),
    districtName: firstNonEmpty(item.district_name, item.author_district),
    stateId: item.author_state_id,
    districtId: item.author_district_id,
  }));
  const blogLookups = blogs.map((item) => ({
    stateId: item.author_state_id,
    districtId: item.author_city_id,
  }));

  // Articles may already have labels; blogs always prefer master ids.
  const [articleLocation, blogLocation] = await Promise.all([
    loadLocationContext(articleLookups),
    loadLocationContext(blogLookups, { preferMasterIds: true }),
  ]);

  const districtById = new Map<number, (typeof articleLocation.districts)[number]>();
  const stateById = new Map<number, (typeof articleLocation.states)[number]>();
  for (const list of [articleLocation, blogLocation]) {
    for (const state of list.states) stateById.set(state.id, state);
    for (const district of list.districts) districtById.set(district.id, district);
  }
  const locationContext = {
    states: Array.from(stateById.values()),
    districts: Array.from(districtById.values()),
  };

  const items: ModerationFeaturedItem[] = [];

  for (const placement of usable) {
    if (placement.content_type === 'blog') {
      const blog = findBlogByContentId(blogs, placement.content_id);
      if (!blog) continue;
      const row = mapBlogToModerationRow(blog, 'approved', locationContext);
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

    if (placement.content_type === 'article') {
      const article = findArticleByContentId(articles, placement.content_id);
      if (!article) continue;
      const row = mapArticleToModerationRow(
        {
          ...article,
          article_id: article.article_id ?? placement.content_id,
        },
        'approved',
        locationContext,
      );
      if (!row) continue;
      items.push({
        id: row.id,
        featuredRecordId: placement.id,
        contentId: placement.content_id,
        title: row.title,
        contentType: 'article',
        typeLabel: row.typeLabel,
        submittedBy: row.submittedBy,
        position: placement.position,
        reviewHref: row.reviewHref,
        userType: row.userType,
        state: row.state,
        district: row.district,
        dateIso: row.dateIso ?? placement.approved_at ?? undefined,
        dateLabel:
          row.dateLabel !== '—'
            ? row.dateLabel
            : placement.approved_at
              ? formatBlogDate(placement.approved_at)
              : row.dateLabel,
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
