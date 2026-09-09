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

export function LandingPage() {
  return (
    <>
      <LandingStoryListFocus />
      <HeroSection />
      <FeaturedStoriesSection />
      <CelebratingStoriesSection />
      <PodcastsSection />
      <StoriesCreatingChangeSection />
      {SHOW_MOMENTS_SECTION ? <MomentsSection /> : null}
      <JourneysSection />
    </>
  );
}
