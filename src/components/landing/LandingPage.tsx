import { distributeBlogStories } from '@/lib/api/blog-sections';
import type { BlogStoryCard } from '@/types/blog';
import type { PodcastEpisode } from '@/data/podcasts';

import { CelebratingStoriesSection } from '@/components/landing/celebrating-stories/CelebratingStoriesSection';
import { FeaturedStoriesSection } from '@/components/landing/featured-stories/FeaturedStoriesSection';
import { HeroSection } from '@/components/landing/hero/HeroSection';
import { JourneysSection } from '@/components/landing/journeys/JourneysSection';
import { LandingStoryListFocus } from '@/components/landing/LandingStoryListFocus';
import { MomentsSection } from '@/components/landing/moments/MomentsSection';
import { PodcastsSection } from '@/components/landing/podcasts/PodcastsSection';
import { StoriesCreatingChangeSection } from '@/components/landing/stories-creating-change/StoriesCreatingChangeSection';

/** Set to `true` when Moments from MY Bharat Community should appear on the landing page. */
const SHOW_MOMENTS_SECTION = false;

type LandingPageProps = {
  blogStories: BlogStoryCard[];
  podcastEpisodes: PodcastEpisode[];
  /** Curated Featured Youth Stories (blogs + articles) from the featured-placement API. */
  featuredStories?: BlogStoryCard[];
  /** Curated podcast strip from the featured-placement API only. */
  featuredPodcasts?: PodcastEpisode[];
};

export function LandingPage({
  blogStories,
  podcastEpisodes,
  featuredStories = [],
  featuredPodcasts = [],
}: LandingPageProps) {
  const { changeFeatured, changeSide, journeys } =
    distributeBlogStories(blogStories);

  return (
    <>
      <LandingStoryListFocus />
      <HeroSection />
      <FeaturedStoriesSection stories={featuredStories} />
      <CelebratingStoriesSection />
      <PodcastsSection episodes={featuredPodcasts} />
      <StoriesCreatingChangeSection
        featured={changeFeatured}
        sideStories={changeSide}
      />
      {SHOW_MOMENTS_SECTION ? <MomentsSection /> : null}
      <JourneysSection
        writtenStories={journeys}
        podcastEpisodes={podcastEpisodes}
      />
    </>
  );
}
