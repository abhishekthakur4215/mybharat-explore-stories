import { distributeBlogStories } from '@/lib/api/blog-sections';
import type { BlogStoryCard } from '@/types/blog';
import type { PodcastEpisode } from '@/data/podcasts';

import { CelebratingStoriesSection } from '@/components/landing/celebrating-stories/CelebratingStoriesSection';
import { FeaturedStoriesSection } from '@/components/landing/featured-stories/FeaturedStoriesSection';
import { HeroSection } from '@/components/landing/hero/HeroSection';
import { JourneysSection } from '@/components/landing/journeys/JourneysSection';
import { MomentsSection } from '@/components/landing/moments/MomentsSection';
import { PodcastsSection } from '@/components/landing/podcasts/PodcastsSection';
import { StoriesCreatingChangeSection } from '@/components/landing/stories-creating-change/StoriesCreatingChangeSection';

type LandingPageProps = {
  blogStories: BlogStoryCard[];
  podcastEpisodes: PodcastEpisode[];
  /** Curated Featured Youth Stories; falls back to listing slice when empty. */
  featuredStories?: BlogStoryCard[];
  /** Curated podcast strip; falls back to listing episodes when empty. */
  featuredPodcasts?: PodcastEpisode[];
};

export function LandingPage({
  blogStories,
  podcastEpisodes,
  featuredStories,
  featuredPodcasts,
}: LandingPageProps) {
  const { featured, changeFeatured, changeSide, journeys } =
    distributeBlogStories(blogStories);

  const homepageFeatured =
    featuredStories && featuredStories.length > 0
      ? featuredStories
      : featured;

  const homepagePodcasts =
    featuredPodcasts && featuredPodcasts.length > 0
      ? featuredPodcasts
      : podcastEpisodes;

  return (
    <>
      <HeroSection />
      <FeaturedStoriesSection stories={homepageFeatured} />
      <CelebratingStoriesSection />
      <PodcastsSection episodes={homepagePodcasts} />
      <StoriesCreatingChangeSection
        featured={changeFeatured}
        sideStories={changeSide}
      />
      <MomentsSection />
      <JourneysSection
        writtenStories={journeys}
        podcastEpisodes={podcastEpisodes}
      />
    </>
  );
}
