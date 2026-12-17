import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import type { PodcastEpisode } from '@/data/podcasts';

let mockHasBeenVisible = false;
const mockLoadFeaturedPodcastStrip = jest.fn();
const mockScrollToJourneys = jest.fn();

jest.mock('@/hooks/useSectionInView', () => ({
  useSectionInView: () => ({
    ref: jest.fn(),
    hasBeenVisible: mockHasBeenVisible,
  }),
}));

jest.mock('@/lib/api/landing-sections', () => ({
  PODCAST_STRIP_LIMIT: 5,
  loadFeaturedPodcastStrip: (...args: unknown[]) =>
    mockLoadFeaturedPodcastStrip(...args),
}));

jest.mock('@/lib/scroll-to-journeys', () => ({
  scrollToJourneysSection: (...args: unknown[]) =>
    mockScrollToJourneys(...args),
}));

jest.mock('./PodcastCard', () => ({
  PodcastCard: ({
    podcast,
    position,
    onSelect,
  }: {
    podcast: PodcastEpisode;
    position: string;
    onSelect: () => void;
  }) => (
    <button
      type="button"
      data-testid={`pod-card-${podcast.id}`}
      data-pos={position}
      onClick={onSelect}
    >
      {podcast.title}
    </button>
  ),
  PodcastCardMeta: ({ podcast }: { podcast: PodcastEpisode }) => (
    <span data-testid={`pod-meta-${podcast.id}`}>{podcast.likes}</span>
  ),
}));

import { PodcastsSection } from './PodcastsSection';

const episodes: PodcastEpisode[] = [
  {
    id: 'p1',
    title: 'Ep 1',
    description: 'Desc 1',
    episode: 'EP 01',
    tags: [],
    summaryTitle: 'Episode one',
    date: '10 Oct 2026',
    duration: '12m',
    views: '100',
    likes: '20',
    imageSrc: '/img/p1.jpg',
    imageAlt: 'P1',
    href: '/podcasts/p1',
  },
  {
    id: 'p2',
    title: 'Ep 2',
    description: '',
    episode: ' ',
    tags: [],
    summaryTitle: 'Episode two',
    date: '11 Oct 2026',
    duration: '15m',
    views: '200',
    likes: '30',
    imageSrc: '/img/p2.jpg',
    imageAlt: 'P2',
  },
  {
    id: 'p3',
    title: 'Ep 3',
    description: 'Desc 3',
    episode: 'EP 03',
    tags: [],
    summaryTitle: 'Episode three',
    date: '12 Oct 2026',
    duration: '18m',
    views: '300',
    likes: '40',
    imageSrc: '/img/p3.jpg',
    imageAlt: 'P3',
  },
  {
    id: 'p4',
    title: 'Ep 4',
    description: 'Desc 4',
    episode: 'EP 04',
    tags: [],
    summaryTitle: 'Episode four',
    date: '13 Oct 2026',
    duration: '20m',
    views: '400',
    likes: '50',
    imageSrc: '/img/p4.jpg',
    imageAlt: 'P4',
  },
];

describe('PodcastsSection', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockHasBeenVisible = false;
  });

  it('handles empty, loading, controlled carousel navigation, and View All scroll', () => {
    const { container, rerender } = render(<PodcastsSection episodes={[]} />);
    expect(container.firstChild).toBeNull();

    rerender(<PodcastsSection episodes={[]} isLoading />);
    expect(screen.getByRole('status')).toHaveTextContent('Fetching podcasts');

    rerender(<PodcastsSection episodes={episodes} />);
    expect(screen.getByTestId('pod-card-p1')).toHaveAttribute(
      'data-pos',
      'active',
    );
    expect(screen.getByTestId('pod-card-p2')).toHaveAttribute(
      'data-pos',
      'next',
    );
    expect(screen.getByTestId('pod-card-p3')).toHaveAttribute(
      'data-pos',
      'hidden',
    );
    expect(screen.getByTestId('pod-card-p4')).toHaveAttribute(
      'data-pos',
      'prev',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Next podcast' }));
    expect(screen.getByTestId('pod-card-p2')).toHaveAttribute(
      'data-pos',
      'active',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Previous podcast' }));
    expect(screen.getByTestId('pod-card-p1')).toHaveAttribute(
      'data-pos',
      'active',
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Go to episode 3' }));
    expect(screen.getByTestId('pod-card-p3')).toHaveAttribute(
      'data-pos',
      'active',
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Go to episode 4' }));
    expect(screen.getByTestId('pod-card-p1')).toHaveAttribute(
      'data-pos',
      'next',
    );

    fireEvent.click(screen.getByTestId('pod-card-p1'));
    expect(screen.getByTestId('pod-card-p1')).toHaveAttribute(
      'data-pos',
      'active',
    );

    const viewAllLinks = screen.getAllByRole('link', { name: /View All/i });
    fireEvent.click(viewAllLinks[0]);
    expect(mockScrollToJourneys).toHaveBeenCalledWith('podcasts');
  });

  it('fetches podcasts lazily when visible and renders empty state if none returned', async () => {
    mockHasBeenVisible = true;
    mockLoadFeaturedPodcastStrip.mockResolvedValueOnce(episodes);

    render(<PodcastsSection />);
    await waitFor(() => {
      expect(screen.getByTestId('pod-card-p1')).toBeInTheDocument();
    });

    mockLoadFeaturedPodcastStrip.mockResolvedValueOnce([]);
    const { container } = render(<PodcastsSection />);
    await waitFor(() => {
      expect(container.firstChild).toBeNull();
    });
  });
});
