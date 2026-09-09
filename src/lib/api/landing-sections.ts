import {
  distributeBlogStories,
  distributeChangeStories,
  fetchBlogStoryCardsInBrowser,
  getJourneyArticleStoryCards,
} from '@/lib/api/blogs';
import {
  FEATURED_ACTIVE_LIMIT_PER_TYPE,
  FEATURED_DEFAULT_CATEGORY,
  hydrateFeaturedPodcastEpisodes,
  hydrateFeaturedStoryCards,
  listFeatured,
  toFeaturedDateString,
} from '@/lib/api/featured';
import { fetchAllPodcastListing, fetchPodcastListing } from '@/lib/api/podcasts';
import {
  mapPodcastItemsToEpisodes,
  mergePodcastEpisodes,
  podcastEpisodesToJourneyItems,
} from '@/lib/mappers/podcast-to-ui';
import type { PodcastEpisode } from '@/data/podcasts';
import type { JourneyItem } from '@/data/journeys';
import type { BlogStoryCard, ChangeStorySideCard } from '@/types/blog';
import type { PodcastApiItem } from '@/types/podcast';

/** Featured strip / carousel shows up to 3 episodes. */
export const PODCAST_STRIP_LIMIT = 3;

/** Stories Creating Change uses a short slice of the article catalog. */
export const CHANGE_STORIES_LIMIT = 10;

/** Overridable so tests can share the in-flight catalog without mocking ESM bindings. */
export const journeyArticleCatalog = {
  fetch: (): Promise<BlogStoryCard[]> => getJourneyArticleStoryCards(),
};

let journeyArticlesPromise: Promise<BlogStoryCard[]> | null = null;

/** Shared in-flight article catalog for Stories Creating Change and Journeys › Article. */
export function loadJourneyArticleStoryCards(): Promise<BlogStoryCard[]> {
  if (!journeyArticlesPromise) {
    journeyArticlesPromise = journeyArticleCatalog.fetch().catch((error) => {
      console.error('[home] Journey articles failed:', error);
      journeyArticlesPromise = null;
      return [] as BlogStoryCard[];
    });
  }
  return journeyArticlesPromise;
}

let journeyPodcastsPromise: Promise<JourneyItem[]> | null = null;
let journeyPodcastsPartial: JourneyItem[] | null = null;
let journeyPodcastsOnPartial: ((items: JourneyItem[]) => void) | undefined;
let publicPodcastListingPromise: Promise<PodcastApiItem[]> | null = null;

function emitJourneyPodcastsPartial(items: JourneyItem[]) {
  journeyPodcastsPartial = items;
  journeyPodcastsOnPartial?.(items);
}

/** First public listing page — shared by Featured podcasts and Journeys › Podcasts. */
export function loadPublicPodcastListing(
  token?: string,
): Promise<PodcastApiItem[]> {
  if (!publicPodcastListingPromise) {
    publicPodcastListingPromise = fetchPodcastListing({ token }).catch(
      (error) => {
        console.error('[home] Podcast listing failed:', error);
        publicPodcastListingPromise = null;
        return [] as PodcastApiItem[];
      },
    );
  }
  return publicPodcastListingPromise;
}

/** Test-only: drop shared landing promises so specs can isolate cache behavior. */
export function resetLandingSectionCaches(): void {
  journeyArticlesPromise = null;
  journeyArticleCatalog.fetch = () => getJourneyArticleStoryCards();
  journeyPodcastsPromise = null;
  journeyPodcastsPartial = null;
  journeyPodcastsOnPartial = undefined;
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
  const listingPromise = loadPublicPodcastListing(token);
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
    // Same as pre-lazy-load home: featured first, then catalog, max 3 cards.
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

export async function loadJourneyBlogStories(): Promise<BlogStoryCard[]> {
  const blogs = await fetchBlogStoryCardsInBrowser();
  return distributeBlogStories(blogs).journeys;
}

export async function loadJourneyPodcastStories(
  token?: string,
  onPartial?: (items: JourneyItem[]) => void,
): Promise<JourneyItem[]> {
  if (onPartial) journeyPodcastsOnPartial = onPartial;
  if (journeyPodcastsPartial) onPartial?.(journeyPodcastsPartial);

  if (!journeyPodcastsPromise) {
    journeyPodcastsPromise = (async () => {
      try {
        const firstPage = await loadPublicPodcastListing(token);
        const firstMapped = podcastEpisodesToJourneyItems(
          mapPodcastItemsToEpisodes(firstPage),
        );
        emitJourneyPodcastsPartial(firstMapped);
        if (firstPage.length === 0) return firstMapped;

        const all = await fetchAllPodcastListing({
          token,
          seed: firstPage,
        }).catch((error) => {
          console.error('[home] Podcast catalog failed:', error);
          return firstPage;
        });
        const mapped = podcastEpisodesToJourneyItems(
          mapPodcastItemsToEpisodes(all),
        );
        emitJourneyPodcastsPartial(mapped);
        return mapped;
      } catch (error) {
        console.error('[home] Podcast listing failed:', error);
        journeyPodcastsPromise = null;
        return journeyPodcastsPartial ?? [];
      }
    })();
  }

  return journeyPodcastsPromise;
}
