import { distributeBlogStories, distributeChangeStories } from '@/lib/api/blogs';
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
  /** Articles loaded from ELK for the Stories Creating Change section. */
  changeStories?: BlogStoryCard[];
};

/** Featured strip shows up to 3 curated episodes; live listing fills the gap. */
const PODCAST_STRIP_FALLBACK_LIMIT = 3;

export function LandingPage({
  blogStories,
  podcastEpisodes,
  featuredStories = [],
  featuredPodcasts = [],
  changeStories,
}: LandingPageProps) {
  const { journeys } = distributeBlogStories(blogStories);
  const changeSectionData = changeStories && changeStories.length > 0
    ? distributeChangeStories(changeStories)
    : distributeBlogStories(blogStories);
  const podcastStripEpisodes =
    featuredPodcasts.length > 0
      ? featuredPodcasts
      : podcastEpisodes.slice(0, PODCAST_STRIP_FALLBACK_LIMIT);

  return (
    <>
      <LandingStoryListFocus />
      <HeroSection />
      <FeaturedStoriesSection stories={featuredStories} />
      <CelebratingStoriesSection />
      <PodcastsSection episodes={podcastStripEpisodes} />
      <StoriesCreatingChangeSection
        featured={changeSectionData.changeFeatured}
        sideStories={changeSectionData.changeSide}
      />
      {SHOW_MOMENTS_SECTION ? <MomentsSection /> : null}
      <JourneysSection
        writtenStories={journeys}
        podcastEpisodes={podcastEpisodes}
      />
    </>
  );
}
