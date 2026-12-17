import { render, screen } from '@testing-library/react';

import { DetailPodcastEpisodeCard } from '@/components/detail/podcast/DetailPodcastEpisodeCard';
import type { JourneyItem } from '@/data/journeys';

const story: JourneyItem = {
  id: 'episode-1',
  tags: ['Youth Leadership', 'Community'],
  title: 'From Ideas to Impact',
  description: 'Young changemakers share their journeys.',
  author: 'Aarav Sharma',
  location: 'Delhi',
  date: '15 July, 2026',
  duration: '24 minutes',
  views: '10.8K views',
  likes: '4.1K likes',
  imageSrc: '/episode.jpg',
  imageAlt: 'Young people recording a podcast',
};

describe('DetailPodcastEpisodeCard', () => {
  it('renders the episode details, metadata, image, and destination', () => {
    render(<DetailPodcastEpisodeCard story={story} href="/podcasts/episode-1" />);

    expect(screen.getByRole('link')).toHaveAttribute('href', '/podcasts/episode-1');
    expect(screen.getByRole('img', { name: story.imageAlt })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: story.title })).toBeInTheDocument();
    expect(screen.getByText(story.description!)).toBeInTheDocument();
    expect(screen.getByText('Youth Leadership')).toBeInTheDocument();
    expect(screen.getByText('Community')).toBeInTheDocument();
    expect(screen.getByText(story.author)).toBeInTheDocument();
    expect(screen.getByText(story.date)).toBeInTheDocument();
    expect(screen.getByText(story.duration!)).toBeInTheDocument();
    expect(screen.getByText(story.views!)).toBeInTheDocument();
    expect(screen.getByText(story.likes)).toBeInTheDocument();
  });

  it('omits optional tags, description, date, duration, and views when absent', () => {
    const sparseStory: JourneyItem = {
      ...story,
      tags: [],
      description: '',
      date: ' ',
      duration: '',
      views: '',
    };
    render(
      <DetailPodcastEpisodeCard story={sparseStory} href="/podcasts/sparse" />,
    );

    expect(screen.queryByText('Youth Leadership')).not.toBeInTheDocument();
    expect(screen.queryByText(story.description!)).not.toBeInTheDocument();
    expect(screen.queryByText(story.date)).not.toBeInTheDocument();
    expect(screen.queryByText(story.duration!)).not.toBeInTheDocument();
    expect(screen.queryByText(story.views!)).not.toBeInTheDocument();
    expect(screen.getByText(sparseStory.author)).toBeInTheDocument();
    expect(screen.getByText(sparseStory.likes)).toBeInTheDocument();
  });
});
