import { render, screen } from '@testing-library/react';

import type { DetailPageContent } from '@/types/detail';

import { PodcastDetailView } from './PodcastDetailView';

jest.mock('@/components/detail/shared/DetailBreadcrumb', () => ({
  DetailBreadcrumb: () => <nav aria-label="Breadcrumb">Podcasts</nav>,
}));

jest.mock('./DetailPodcastEngagement', () => ({
  DetailPodcastEngagement: () => <div>Podcast engagement</div>,
}));

jest.mock('./DetailPodcastPlayer', () => ({
  DetailPodcastPlayer: () => <div>Podcast player</div>,
}));

jest.mock('./DetailPodcastRelated', () => ({
  DetailPodcastRelated: () => <div>Related podcasts</div>,
}));

jest.mock('./DetailPodcastShareBar', () => ({
  DetailPodcastShareBar: ({ title }: { title: string }) => (
    <button type="button" aria-label={`Share ${title}`}>
      Share
    </button>
  ),
}));

const baseContent: DetailPageContent = {
  id: 'my-journey',
  type: 'podcast',
  tag: 'Youth Voices',
  tags: ['Education', 'Community'],
  title: 'Young people shaping their communities',
  description: 'A conversation with youth leaders.',
  body: ['The guests share practical lessons from their journey.'],
  summaryTitle: 'In this episode',
  author: 'MY Bharat Podcast',
  location: 'India',
  date: '15 Jul 2026',
  likes: '25',
  views: '1,200',
  duration: '45 min',
  episode: 'Ep. 5',
  guests: [
    {
      name: 'Asha Rao',
      role: 'Community organizer',
      location: 'Delhi',
      imageSrc: '/images/asha.jpg',
      imageAlt: 'Asha Rao',
    },
    {
      name: 'Rohan Patel',
      role: 'Volunteer',
      imageAlt: 'Rohan Patel',
    },
  ],
  interviewer: {
    name: 'Host One',
    role: 'Interviewer',
    imageAlt: 'Host One',
  },
  imageSrc: '/images/podcast-cover.jpg',
  imageAlt: 'Podcast cover',
  heroMediaType: 'video',
  relatedIds: [],
};

describe('PodcastDetailView', () => {
  it('renders episode metadata, guests, interviewer, and public page sections', () => {
    render(<PodcastDetailView content={baseContent} />);

    expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toHaveTextContent(
      'Podcasts',
    );
    expect(
      screen.getByRole('heading', {
        name: 'Young people shaping their communities',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('EPISODE 5')).toBeInTheDocument();
    expect(screen.getByText('45 min Watch')).toBeInTheDocument();
    expect(screen.getByText('1,200 Views')).toBeInTheDocument();
    expect(screen.getByText('25 Likes')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Podcast cover' })).toBeInTheDocument();
    expect(screen.getByText('The guests share practical lessons from their journey.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Guests' })).toBeInTheDocument();
    expect(screen.getByText('Asha Rao , Delhi')).toBeInTheDocument();
    expect(screen.getByText('Rohan Patel')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Interviewer' })).toBeInTheDocument();
    expect(screen.getByText('Host One')).toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: 'Share Young people shaping their communities',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('Podcast player')).toBeInTheDocument();
    expect(screen.getByText('Podcast engagement')).toBeInTheDocument();
    expect(screen.getByText('Related podcasts')).toBeInTheDocument();
  });

  it('omits empty optional metadata, people, and public chrome when embedded', () => {
    const content = {
      ...baseContent,
      tags: [],
      duration: '  ',
      episode: 'Episode 7',
      description: '',
      date: '',
      likes: '— Likes',
      views: '',
      guests: [],
      interviewer: undefined,
    };
    render(<PodcastDetailView content={content} embedded />);

    expect(screen.getByText('EPISODE 7')).toBeInTheDocument();
    expect(screen.getByRole('main')).not.toHaveAttribute('id');
    expect(
      screen.queryByRole('navigation', { name: 'Breadcrumb' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('45 min Watch')).not.toBeInTheDocument();
    expect(screen.queryByText(/Views/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Likes/)).not.toBeInTheDocument();
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Share/ })).not.toBeInTheDocument();
    expect(screen.queryByText('Podcast engagement')).not.toBeInTheDocument();
    expect(screen.queryByText('Related podcasts')).not.toBeInTheDocument();
  });
});
