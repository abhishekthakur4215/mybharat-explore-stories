import { LandingPageClientBridge } from '@/components/landing/LandingPageClientBridge';

<<<<<<< HEAD
import { getBlogStoryCards, getCreatingChangeStoryCards } from '@/lib/api/blogs';
import { listFeatured } from '@/lib/api/featured';
import {
  FEATURED_ACTIVE_LIMIT_PER_TYPE,
  FEATURED_DEFAULT_CATEGORY,
} from '@/lib/api/featured';
import {
  hydrateFeaturedPodcastEpisodes,
  hydrateFeaturedStoryCards,
} from '@/lib/api/featured';
import { getPodcastEpisodes } from '@/lib/api/podcasts';
import type { BlogStoryCard } from '@/types/blog';
import type { PodcastEpisode } from '@/data/podcasts';

import { LandingPage } from '@/components/landing/LandingPage';

async function readPortalToken(): Promise<string | undefined> {
  try {
    const store = await cookies();
    return store.get('token')?.value?.trim() || undefined;
  } catch {
    return undefined;
  }
}

/** Featured Youth Stories: blogs + articles from featured placements (position order). */
async function loadFeaturedStoriesStrip(
  token?: string,
): Promise<BlogStoryCard[]> {
  try {
    const placements = await listFeatured(
      {
        category: FEATURED_DEFAULT_CATEGORY,
        featured: true,
        include_expired: false,
        limit: FEATURED_ACTIVE_LIMIT_PER_TYPE,
      },
      { token },
    );
    return hydrateFeaturedStoryCards(placements, { token });
  } catch (error) {
    console.error('[home] Featured stories strip failed:', error);
    return [];
  }
}

async function loadFeaturedPodcastStrip(
  token?: string,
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
    return hydrateFeaturedPodcastEpisodes(placements);
  } catch (error) {
    console.error('[home] Featured podcast strip failed:', error);
    return [];
  }
}

export default async function Home() {
  const token = await readPortalToken();
  const [
    blogStories,
    podcastEpisodes,
    featuredStories,
    featuredPodcasts,
    changeStories,
  ] = await Promise.all([
    getBlogStoryCards(),
    getPodcastEpisodes(),
    loadFeaturedStoriesStrip(token),
    loadFeaturedPodcastStrip(token),
    getCreatingChangeStoryCards(),
  ]);

  return (
    <main id="main-content">
      <LandingPage
        blogStories={blogStories}
        podcastEpisodes={podcastEpisodes}
        featuredStories={featuredStories}
        featuredPodcasts={featuredPodcasts}
        changeStories={changeStories}
      />
    </main>
  );
=======
export default function Home() {
  return <LandingPageClientBridge />;
>>>>>>> 5b18a7688bc2d312e9fe93e73e3073d6e73d715c
}
