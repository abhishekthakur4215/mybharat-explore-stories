'use client';

import { useEffect, useState } from 'react';

import { LandingPage } from '@/components/landing/LandingPage';
import { fetchBlogStoryCardsInBrowser, getJourneyArticleStoryCards } from '@/lib/api/blogs';
import {
  FEATURED_ACTIVE_LIMIT_PER_TYPE,
  FEATURED_DEFAULT_CATEGORY,
  hydrateFeaturedPodcastEpisodes,
  hydrateFeaturedStoryCards,
  listFeatured,
  toFeaturedDateString,
} from '@/lib/api/featured';
import { fetchAllPodcastListing } from '@/lib/api/podcasts';
import { mapPodcastItemsToEpisodes } from '@/lib/mappers/podcast-to-ui';
import { readAuthToken } from '@/lib/auth-token';
import type { PodcastEpisode } from '@/data/podcasts';
import type { BlogStoryCard } from '@/types/blog';
import type { PodcastApiItem } from '@/types/podcast';

type LandingData = {
  blogStories: BlogStoryCard[];
  podcastEpisodes: PodcastEpisode[];
  featuredStories: BlogStoryCard[];
  featuredPodcasts: PodcastEpisode[];
  changeStories: BlogStoryCard[];
  articleStories: BlogStoryCard[];
};

const EMPTY_LANDING_DATA: LandingData = {
  blogStories: [],
  podcastEpisodes: [],
  featuredStories: [],
  featuredPodcasts: [],
  changeStories: [],
  articleStories: [],
};

async function loadFeaturedStoriesStrip(token?: string): Promise<BlogStoryCard[]> {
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

async function loadFeaturedPodcastStrip(
  token?: string,
  podcastItems: PodcastApiItem[] = [],
): Promise<PodcastEpisode[]> {
  try {
    const placements = await listFeatured(
      {
        content_type: 'podcast',
        featured: true,
        limit: 3,
      },
      { token },
    );
    return hydrateFeaturedPodcastEpisodes(placements, { podcastItems });
  } catch (error) {
    console.warn('[home] Featured podcast strip fallback to default:', error);
    return [];
  }
}

async function loadLandingData(): Promise<LandingData> {
  const token = readAuthToken() || undefined;

  const [blogStories, podcastItems, featuredStories, articleStories] =
    await Promise.all([
      fetchBlogStoryCardsInBrowser(),
      // Full catalog for Journeys › Podcasts (client-side pagination).
      // Featured strip reuses the same payload — no extra admin-ajax.
      fetchAllPodcastListing({ token }).catch((error) => {
        console.error('[home] Podcast listing failed:', error);
        return [] as PodcastApiItem[];
      }),
      loadFeaturedStoriesStrip(token),
      getJourneyArticleStoryCards().catch((error) => {
        console.error('[home] Journey articles failed:', error);
        return [] as BlogStoryCard[];
      }),
    ]);

  const podcastEpisodes = mapPodcastItemsToEpisodes(podcastItems);
  const featuredPodcasts = await loadFeaturedPodcastStrip(token, podcastItems);

  return {
    blogStories,
    podcastEpisodes,
    featuredStories,
    featuredPodcasts,
    changeStories: articleStories.slice(0, 10),
    articleStories,
  };
}

export function LandingPageClientBridge() {
  const [data, setData] = useState<LandingData | null>(null);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const next = await loadLandingData();
        if (!cancelled) setData(next);
      } catch (error) {
        console.error('[home] Landing data failed:', error);
        if (!cancelled) setData(EMPTY_LANDING_DATA);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const isLoading = data === null;
  const resolved = data ?? EMPTY_LANDING_DATA;

  return (
    <main id="main-content">
      <LandingPage
        isLoading={isLoading}
        blogStories={resolved.blogStories}
        podcastEpisodes={resolved.podcastEpisodes}
        featuredStories={resolved.featuredStories}
        featuredPodcasts={resolved.featuredPodcasts}
        changeStories={resolved.changeStories}
        articleStories={resolved.articleStories}
      />
    </main>
  );
}
