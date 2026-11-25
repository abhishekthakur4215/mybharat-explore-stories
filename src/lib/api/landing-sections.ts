import {
  distributeChangeStories,
  getJourneyArticlePage,
  getJourneyArticleStoryCards,
  getJourneyBlogPage,
} from '@/lib/api/blogs';
import {
  FEATURED_ACTIVE_LIMIT_PER_TYPE,
  FEATURED_DEFAULT_CATEGORY,
  hydrateFeaturedPodcastEpisodes,
  hydrateFeaturedStoryCards,
  listFeatured,
  toFeaturedDateString,
} from '@/lib/api/featured';
import { fetchPublicPodcastPage } from '@/lib/api/podcasts';
import { fetchReelsPageFromSearchApi } from '@/lib/api/search-content';
import {
  mapPodcastItemsToEpisodes,
  mergePodcastEpisodes,
  podcastEpisodesToJourneyItems,
} from '@/lib/mappers/podcast-to-ui';
import type { CommunityMoment } from '@/data/moments';
import type { PodcastEpisode } from '@/data/podcasts';
import type { JourneyItem } from '@/data/journeys';
import type { BlogStoryCard, ChangeStorySideCard } from '@/types/blog';
import type { PodcastApiItem } from '@/types/podcast';

/** Featured strip / carousel shows up to 3 episodes. */
export const PODCAST_STRIP_LIMIT = 3;

/** Moments strip / carousel shows up to 4 reels. */
export const MOMENTS_STRIP_LIMIT = 4;

/** Stories Creating Change uses a short slice of the article catalog. */
export const CHANGE_STORIES_LIMIT = 10;

export type JourneyListPage<T> = {
  items: T[];
  total: number;
};

/** Overridable so tests can share the in-flight catalog without mocking ESM bindings. */
export const journeyArticleCatalog = {
  fetch: (): Promise<BlogStoryCard[]> =>
    getJourneyArticleStoryCards({ limit: CHANGE_STORIES_LIMIT }),
};

let journeyArticlesPromise: Promise<BlogStoryCard[]> | null = null;
let publicPodcastListingPromise: Promise<PodcastApiItem[]> | null = null;

/** Shared in-flight article list for Stories Creating Change (limit 10, not the full catalog). */
export function loadJourneyArticleStoryCards(): Promise<BlogStoryCard[]> {
  if (!journeyArticlesPromise) {
    journeyArticlesPromise = journeyArticleCatalog
      .fetch()
      .catch((error) => {
        console.error('[home] Journey articles failed:', error);
        return [] as BlogStoryCard[];
      })
      .finally(() => {
        journeyArticlesPromise = null;
      });
  }
  return journeyArticlesPromise;
}

/** First public listing page — featured strip. POST `{ page, limit }` like article/blog. */
export function loadPublicPodcastListing(): Promise<PodcastApiItem[]> {
  if (!publicPodcastListingPromise) {
    publicPodcastListingPromise = fetchPublicPodcastPage({
      page: 1,
      limit: 10,
    })
      .then((page) => page.items)
      .catch((error) => {
        console.error('[home] Podcast listing failed:', error);
        publicPodcastListingPromise = null;
        return [] as PodcastApiItem[];
      });
  }
  return publicPodcastListingPromise;
}

/** Test-only: drop shared landing promises so specs can isolate cache behavior. */
export function resetLandingSectionCaches(): void {
  journeyArticlesPromise = null;
  journeyArticleCatalog.fetch = () =>
    getJourneyArticleStoryCards({ limit: CHANGE_STORIES_LIMIT });
  publicPodcastListingPromise = null;
}

export async function loadFeaturedStoriesStrip(
  token?: string,
): Promise<BlogStoryCard[]> {
  try {
    const placements = await listFeatured(
      {
        category: FEATURED_DEFAULT_CATEGORY,
        featured: true,
        include_expired: false,
        to_date: toFeaturedDateString(),
        limit: FEATURED_ACTIVE_LIMIT_PER_TYPE,
      },
      { token },
    );
    const homepageSlots = placements.filter(
      (item) =>
        item.position >= 1 && item.position <= FEATURED_ACTIVE_LIMIT_PER_TYPE,
    );
    return hydrateFeaturedStoryCards(homepageSlots, { token });
  } catch (error) {
    console.warn('[home] Featured stories strip fallback to default:', error);
    return [];
  }
}

export async function loadFeaturedPodcastStrip(
  token?: string,
): Promise<PodcastEpisode[]> {
  const listingPromise = loadPublicPodcastListing();
  try {
    const placements = await listFeatured(
      {
        content_type: 'podcast',
        featured: true,
        limit: PODCAST_STRIP_LIMIT,
      },
      { token },
    );
    const listing = await listingPromise;
    const featured = await hydrateFeaturedPodcastEpisodes(placements, {
      podcastItems: listing,
    });
    const catalog = mapPodcastItemsToEpisodes(listing);
    return mergePodcastEpisodes(featured, catalog).slice(0, PODCAST_STRIP_LIMIT);
  } catch (error) {
    console.warn('[home] Featured podcast strip fallback to default:', error);
    const listing = await listingPromise.catch(() => [] as PodcastApiItem[]);
    return mapPodcastItemsToEpisodes(listing).slice(0, PODCAST_STRIP_LIMIT);
  }
}

export async function loadChangeSectionStories(): Promise<{
  changeFeatured: BlogStoryCard | undefined;
  changeSide: ChangeStorySideCard[];
}> {
  const articles = await loadJourneyArticleStoryCards();
  return distributeChangeStories(articles.slice(0, CHANGE_STORIES_LIMIT));
}

export type JourneyListFilters = {
  dateFrom?: string;
  dateTo?: string;
  /** Selected state names. */
  states?: string[];
  /** Selected district names. */
  districts?: string[];
  /** Selected category names. */
  categories?: string[];
};

/** Single value or array (or undefined) from a name list, omitting blanks. */
function toNameFilter(values?: string[]): string | string[] | undefined {
  const items = (values ?? []).map((value) => value.trim()).filter(Boolean);
  if (items.length === 0) return undefined;
  return items.length === 1 ? items[0] : items;
}

export async function loadJourneyBlogPage(
  page: number,
  limit: number,
  filters?: JourneyListFilters,
): Promise<JourneyListPage<BlogStoryCard>> {
  try {
    return await getJourneyBlogPage({
      page,
      limit,
      from_date: filters?.dateFrom,
      to_date: filters?.dateTo,
      author_state: toNameFilter(filters?.states),
      author_district: toNameFilter(filters?.districts),
      category_name: toNameFilter(filters?.categories),
    });
  } catch (error) {
    console.error('[home] Journey blogs failed:', error);
    return { items: [], total: 0 };
  }
}

export async function loadJourneyArticlePage(
  page: number,
  limit: number,
  filters?: JourneyListFilters,
): Promise<JourneyListPage<BlogStoryCard>> {
  try {
    return await getJourneyArticlePage({
      page,
      limit,
      from_date: filters?.dateFrom,
      to_date: filters?.dateTo,
      author_state: toNameFilter(filters?.states),
      author_district: toNameFilter(filters?.districts),
      category_name: toNameFilter(filters?.categories),
    });
  } catch (error) {
    console.error('[home] Journey articles failed:', error);
    return { items: [], total: 0 };
  }
}

export async function loadJourneyPodcastPage(
  page: number,
  limit: number,
  filters?: JourneyListFilters,
): Promise<JourneyListPage<JourneyItem>> {
  try {
    const result = await fetchPublicPodcastPage({
      page,
      limit,
      from_date: filters?.dateFrom,
      to_date: filters?.dateTo,
      author_state: toNameFilter(filters?.states),
      author_district: toNameFilter(filters?.districts),
      category_name: toNameFilter(filters?.categories),
    });
    return {
      items: podcastEpisodesToJourneyItems(
        mapPodcastItemsToEpisodes(result.items),
      ),
      total: result.total,
    };
  } catch (error) {
    console.error('[home] Journey podcasts failed:', error);
    return { items: [], total: 0 };
  }
}

/** Landing Moments strip — latest published reels from ELK. */
export async function loadMomentsStrip(
  limit = MOMENTS_STRIP_LIMIT,
): Promise<CommunityMoment[]> {
  try {
    const page = await fetchReelsPageFromSearchApi({ page: 1, limit });
    return page.items.slice(0, limit);
  } catch (error) {
    console.error('[home] Moments strip failed:', error);
    return [];
  }
}

/** Journeys › Reels tab — paged ELK `/reels_list` with journey filters. */
export async function loadJourneyReelPage(
  page: number,
  limit: number,
  filters?: JourneyListFilters,
): Promise<JourneyListPage<CommunityMoment>> {
  try {
    return await fetchReelsPageFromSearchApi({
      page,
      limit,
      from_date: filters?.dateFrom,
      to_date: filters?.dateTo,
      creator_state: toNameFilter(filters?.states),
      creator_district: toNameFilter(filters?.districts),
      category_name: toNameFilter(filters?.categories),
    });
  } catch (error) {
    console.error('[home] Journey reels failed:', error);
    return { items: [], total: 0 };
  }
}
