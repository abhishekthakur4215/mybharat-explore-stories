import { render, screen, waitFor } from '@testing-library/react';

import type { DetailPageContent } from '@/types/detail';

const mockFetchNonces = jest.fn();
const mockIncrementViews = jest.fn();

jest.mock('@/lib/api/podcast-engagement', () => ({
  fetchPodcastNonces: (...args: unknown[]) => mockFetchNonces(...args),
  incrementPodcastViews: (...args: unknown[]) => mockIncrementViews(...args),
}));

jest.mock('@/components/detail/shared/DetailShareBar', () => ({
  DetailShareBar: ({
    shareLabel,
    likeLabel,
    title,
  }: {
    shareLabel: string;
    likeLabel: string;
    title?: string;
  }) => (
    <div data-testid="podcast-share-bar">
      {shareLabel}|{likeLabel}|{title}
    </div>
  ),
}));

import { DetailPodcastEngagement } from './DetailPodcastEngagement';
import { DetailPodcastPlayer } from './DetailPodcastPlayer';
import { DetailPodcastRelated } from './DetailPodcastRelated';
import { DetailPodcastShareBar } from './DetailPodcastShareBar';

const podcastContent: DetailPageContent = {
  id: 'ep-1',
  type: 'podcast',
  title: 'Yuva Podcast',
  description: 'Episode desc',
  tag: 'Podcast',
  likes: '0',
  author: 'Host',
  location: 'India',
  date: '01 Nov 2026',
  imageSrc: '/img/pod.jpg',
  imageAlt: 'Podcast cover',
  heroMediaType: 'video',
  body: ['Summary'],
  relatedIds: [],
  enablePodcastEngagement: true,
  engagementPostId: '99',
};

describe('Podcast detail subcomponents', () => {
  let warnSpy: jest.SpyInstance;

  beforeAll(() => {
    warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterAll(() => {
    warnSpy.mockRestore();
  });

  it('tracks podcast views when enabled and handles missing nonce or errors', async () => {
    mockFetchNonces.mockResolvedValueOnce({ viewNonce: 'vn-1' });
    const u1 = render(<DetailPodcastEngagement content={podcastContent} />);
    await waitFor(() => {
      expect(mockIncrementViews).toHaveBeenCalledWith({
        postSlug: 'ep-1',
        nonce: 'vn-1',
      });
    });
    u1.unmount();

    mockFetchNonces.mockResolvedValueOnce({ viewNonce: '' });
    const u2 = render(<DetailPodcastEngagement content={podcastContent} />);
    await waitFor(() => {
      expect(mockFetchNonces).toHaveBeenCalledTimes(2);
    });
    expect(mockIncrementViews).toHaveBeenCalledTimes(1);
    u2.unmount();

    mockFetchNonces.mockRejectedValueOnce(new Error('nonce err'));
    render(<DetailPodcastEngagement content={podcastContent} />);
    await waitFor(() => {
      expect(warnSpy).toHaveBeenCalled();
    });

    render(
      <DetailPodcastEngagement
        content={{ ...podcastContent, enablePodcastEngagement: false }}
      />,
    );
  });

  it('renders DetailPodcastPlayer for YouTube, poster YouTube, MP4, external link, and image fallback', () => {
    const { rerender, container } = render(
      <DetailPodcastPlayer
        content={{
          ...podcastContent,
          videoSrc: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        }}
      />,
    );
    expect(container.querySelector('iframe')).toHaveAttribute(
      'src',
      'https://www.youtube.com/embed/dQw4w9WgXcQ?rel=0',
    );

    rerender(
      <DetailPodcastPlayer
        content={{
          ...podcastContent,
          videoSrc: '',
          imageSrc: 'https://youtu.be/abc123XYZ00',
        }}
      />,
    );
    expect(container.querySelector('iframe')).toBeInTheDocument();

    rerender(
      <DetailPodcastPlayer
        content={{
          ...podcastContent,
          videoSrc: 'https://cdn.test/ep1.mp4',
          videoType: 'file',
        }}
      />,
    );
    expect(container.querySelector('video')).toBeInTheDocument();

    rerender(
      <DetailPodcastPlayer
        content={{
          ...podcastContent,
          videoSrc: 'https://vimeo.com/12345',
          videoType: undefined,
        }}
      />,
    );
    expect(
      screen.getByRole('link', { name: 'Open video for Yuva Podcast' }),
    ).toHaveAttribute('href', 'https://vimeo.com/12345');

    rerender(
      <DetailPodcastPlayer
        content={{
          ...podcastContent,
          videoSrc: undefined,
          imageSrc: '/img/pod.jpg',
        }}
      />,
    );
    expect(screen.getByAltText('Podcast cover')).toBeInTheDocument();
  });

  it('renders DetailPodcastRelated for items and empty list, and renders DetailPodcastShareBar', () => {
    const { container, rerender } = render(
      <DetailPodcastRelated
        content={{ ...podcastContent, relatedItems: [], relatedIds: [] }}
      />,
    );
    expect(container.firstChild).toBeNull();

    rerender(
      <DetailPodcastRelated
        content={{
          ...podcastContent,
          relatedItems: [
            {
              id: 'ep-2',
              type: 'podcast',
              title: 'Next Episode',
              description: 'Next episode description',
              tag: 'Youth',
              author: 'Host 2',
              location: 'Delhi',
              date: '02 Nov 2026',
              likes: '0',
              imageSrc: '/img/ep2.jpg',
              imageAlt: 'Ep 2',
              heroMediaType: 'video',
              body: [],
              relatedIds: [],
            },
          ],
        }}
      />,
    );
    expect(screen.getByText('Next Episode')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View All' })).toBeInTheDocument();

    render(<DetailPodcastShareBar title="Share Ep" description="Desc" />);
    expect(screen.getByTestId('podcast-share-bar')).toHaveTextContent(
      'Share this Podcast|Like this Podcast|Share Ep',
    );
  });
});
