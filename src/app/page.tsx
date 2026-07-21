import { getBlogStoryCards } from '@/lib/api/blogs';
import { listFeatured } from '@/lib/api/featured';
import {
  hydrateFeaturedBlogCards,
  hydrateFeaturedPodcastEpisodes,
} from '@/lib/api/featured-hydrate';
import { BLOG_SECTION_LIMITS } from '@/lib/api/blog-config';
import { getPodcastEpisodes } from '@/lib/api/podcasts';
import type { BlogStoryCard } from '@/types/blog';
import type { PodcastEpisode } from '@/data/podcasts';

import { LandingPage } from '@/components/landing/LandingPage';

async function loadFeaturedBlogStrip(): Promise<BlogStoryCard[]> {
  try {
    const placements = await listFeatured({
      content_type: 'blog',
      featured: true,
      limit: BLOG_SECTION_LIMITS.featured,
    });
    return hydrateFeaturedBlogCards(placements);
  } catch (error) {
    console.error('[home] Featured blog strip failed:', error);
    return [];
  }
}

async function loadFeaturedPodcastStrip(): Promise<PodcastEpisode[]> {
  try {
    const placements = await listFeatured({
      content_type: 'podcast',
      featured: true,
      limit: 3,
    });
    return hydrateFeaturedPodcastEpisodes(placements);
  } catch (error) {
    console.error('[home] Featured podcast strip failed:', error);
    return [];
  }
}

export default async function Home() {
  const [blogStories, podcastEpisodes, featuredStories, featuredPodcasts] =
    await Promise.all([
      getBlogStoryCards(),
      getPodcastEpisodes(),
      loadFeaturedBlogStrip(),
      loadFeaturedPodcastStrip(),
    ]);

  return (
    <main id="main-content">
      <LandingPage
        blogStories={blogStories}
        podcastEpisodes={podcastEpisodes}
        featuredStories={featuredStories}
        featuredPodcasts={featuredPodcasts}
      />
    </main>
  );
}
