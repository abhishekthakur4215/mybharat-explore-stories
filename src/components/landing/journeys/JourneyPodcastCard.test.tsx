import { render, screen } from '@testing-library/react';

import type { JourneyItem } from '@/data/journeys';

import { JourneyPodcastCard } from './JourneyPodcastCard';

const baseItem: JourneyItem = {
  id: 'jp-1',
  type: 'podcast',
  title: 'Podcast Title',
  description: 'Podcast summary',
  tag: 'Leadership',
  tags: ['Leadership', 'Youth'],
  author: 'Host',
  location: 'Delhi',
  date: '14 Oct 2026',
  duration: '10 min',
  views: '1.2K',
  likes: '320',
  imageSrc: '/img/jp.jpg',
  imageAlt: 'Podcast cover',
  href: '/podcasts/jp-1',
};

describe('JourneyPodcastCard', () => {
  it('renders link card with tags and all metadata fields', () => {
    render(<JourneyPodcastCard story={baseItem} />);

    expect(screen.getByRole('link')).toHaveAttribute('href', '/podcasts/jp-1');
    expect(screen.getByText('Leadership')).toBeInTheDocument();
    expect(screen.getByText('Youth')).toBeInTheDocument();
    expect(screen.getByText('Podcast summary')).toBeInTheDocument();
    expect(screen.getByText('14 Oct 2026')).toBeInTheDocument();
    expect(screen.getByText('10 min')).toBeInTheDocument();
    expect(screen.getByText('1.2K')).toBeInTheDocument();
    expect(screen.getByText('320')).toBeInTheDocument();
  });

  it('falls back to single tag, div wrapper when no href, and handles empty metadata', () => {
    const { rerender } = render(
      <JourneyPodcastCard
        story={{
          ...baseItem,
          tags: [],
          tag: ' Culture ',
          description: '',
          date: '',
          duration: undefined,
          views: undefined,
          likes: undefined,
          href: undefined,
        }}
      />,
    );

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText('Culture')).toBeInTheDocument();

    rerender(
      <JourneyPodcastCard
        story={{ ...baseItem, tags: [], tag: '  ' }}
        href="/podcasts/custom"
      />,
    );
    expect(screen.getByRole('link')).toHaveAttribute('href', '/podcasts/custom');
  });
});
