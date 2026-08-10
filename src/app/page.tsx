import { cookies } from 'next/headers';

import { getBlogStoryCards } from '@/lib/api/blogs';
import { listFeatured } from '@/lib/api/featured';
import {
  FEATURED_ACTIVE_LIMIT_PER_TYPE,
  FEATURED_DEFAULT_CATEGORY,
} from '@/lib/api/featured-config';
import {
  hydrateFeaturedPodcastEpisodes,
  hydrateFeaturedStoryCards,
} from '@/lib/api/featured-hydrate';
import { getPodcastEpisodes } from '@/lib/api/podcasts';
import type { BlogStoryCard } from '@/types/blog';
import type { PodcastEpisode } from '@/data/podcasts';
import type { FeaturedContent } from '@/types/featured';

import { LandingPage } from '@/components/landing/LandingPage';

async function readPortalToken(): Promise<string | undefined> {
  try {
    const store = await cookies();
    return store.get('token')?.value?.trim() || undefined;
  } catch {
    return undefined;
  }
}

function sortByPosition(a: FeaturedContent, b: FeaturedContent): number {
  return a.position - b.position;
}

/** One featured API round-trip for both landing strips. */
async function loadFeaturedStrips(token?: string): Promise<{
  stories: BlogStoryCard[];
  podcasts: PodcastEpisode[];
}> {
  try {
    const placements = await listFeatured(
      {
        featured: true,
        include_expired: false,
      },
      { token },
    );

    const storyPlacements = placements
      .filter(
        (item) =>
          (item.content_type === 'blog' || item.content_type === 'article') &&
          item.category === FEATURED_DEFAULT_CATEGORY,
      )
      .sort(sortByPosition)
      .slice(0, FEATURED_ACTIVE_LIMIT_PER_TYPE);

    const podcastPlacements = placements
      .filter((item) => item.content_type === 'podcast')
      .sort(sortByPosition)
      .slice(0, FEATURED_ACTIVE_LIMIT_PER_TYPE);

    const [stories, podcasts] = await Promise.all([
      hydrateFeaturedStoryCards(storyPlacements, { token }),
      hydrateFeaturedPodcastEpisodes(podcastPlacements),
    ]);

    return { stories, podcasts };
  } catch (error) {
    console.error('[home] Featured strips failed:', error);
    return { stories: [], podcasts: [] };
  }
}

export default async function Home() {
  const token = await readPortalToken();
  const [blogStories, podcastEpisodes, featuredStrips] = await Promise.all([
    getBlogStoryCards(),
    getPodcastEpisodes(),
    loadFeaturedStrips(token),
  ]);

  return (
    <main id="main-content">
      <LandingPage
        blogStories={blogStories}
        podcastEpisodes={podcastEpisodes}
        featuredStories={featuredStrips.stories}
        featuredPodcasts={featuredStrips.podcasts}
      />
    </main>
  );
}
