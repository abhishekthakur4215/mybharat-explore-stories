import { podcastEpisodesToJourneyItems } from '@/lib/mappers/podcast-to-ui';
import type { BlogStoryCard } from '@/types/blog';
import type { PodcastEpisode } from '@/data/podcasts';

import { JourneysExplorer } from './JourneysExplorer';

type JourneysSectionProps = {
  writtenStories: BlogStoryCard[];
  podcastEpisodes?: PodcastEpisode[];
};

export function JourneysSection({
  writtenStories,
  podcastEpisodes = [],
}: JourneysSectionProps) {
  const podcastStories = podcastEpisodesToJourneyItems(podcastEpisodes);

  return (
    <JourneysExplorer
      sectionId="journeys-section"
      writtenStories={writtenStories}
      podcastStories={podcastStories}
    />
  );
}
