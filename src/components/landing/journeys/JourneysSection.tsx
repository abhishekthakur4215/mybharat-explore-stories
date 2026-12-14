import { podcastEpisodesToJourneyItems } from '@/lib/mappers/podcast-to-ui';
import type { BlogStoryCard } from '@/types/blog';
import type { PodcastEpisode } from '@/data/podcasts';

import { JourneysExplorer } from './JourneysExplorer';

const HOMEPAGE_CARD_DESCRIPTION_MAX_WORDS = 70;

type JourneysSectionProps = {
  writtenStories?: BlogStoryCard[];
  articleStories?: BlogStoryCard[];
  podcastEpisodes?: PodcastEpisode[];
  isLoading?: boolean;
};

export function JourneysSection({
  writtenStories,
  articleStories = [],
  podcastEpisodes = [],
  isLoading = false,
}: JourneysSectionProps) {
  const lazy = writtenStories === undefined;

  if (lazy) {
    return (
      <JourneysExplorer
        sectionId="journeys-section"
        lazy
        descriptionMaxWords={HOMEPAGE_CARD_DESCRIPTION_MAX_WORDS}
      />
    );
  }

  const podcastStories = podcastEpisodesToJourneyItems(podcastEpisodes);

  return (
    <JourneysExplorer
      sectionId="journeys-section"
      writtenStories={writtenStories}
      articleStories={articleStories}
      podcastStories={podcastStories}
      isLoading={isLoading}
    />
  );
}
