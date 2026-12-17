import { render, screen } from '@testing-library/react';

const mockNotFound = jest.fn(() => {
  throw new Error('NEXT_NOT_FOUND');
});

const mockCookies = jest.fn();

jest.mock('next/headers', () => ({
  cookies: () => mockCookies(),
}));

jest.mock('next/navigation', () => ({
  notFound: () => mockNotFound(),
}));

jest.mock('@/components/detail/article/ArticleDetailClientBridge', () => ({
  ArticleDetailClientBridge: ({ id }: { id: string }) => (
    <div data-testid="article-bridge">{id}</div>
  ),
}));
jest.mock('@/components/detail/story/StoryDetailClientBridge', () => ({
  StoryDetailClientBridge: ({ id }: { id: string }) => (
    <div data-testid="story-bridge">{id}</div>
  ),
}));
jest.mock('@/components/detail/moment/MomentDetailClientBridge', () => ({
  MomentDetailClientBridge: ({ id }: { id: string }) => (
    <div data-testid="moment-bridge">{id}</div>
  ),
}));
jest.mock('@/components/detail/podcast/PodcastDetailClientBridge', () => ({
  PodcastDetailClientBridge: ({ id }: { id: string }) => (
    <div data-testid="podcast-bridge">{id}</div>
  ),
}));
jest.mock('@/components/detail/DetailPageView', () => ({
  DetailPageView: ({ content }: { content: { title: string } }) => (
    <div data-testid="detail-page-view">{content.title}</div>
  ),
}));
jest.mock('@/components/detail/gallery/GalleryDetailView', () => ({
  GalleryDetailView: ({ content }: { content: { title: string } }) => (
    <div data-testid="gallery-detail-view">{content.title}</div>
  ),
}));
jest.mock('@/components/detail/gallery/StoredGalleryDetailBridge', () => ({
  StoredGalleryDetailBridge: ({ id }: { id: string }) => (
    <div data-testid="stored-gallery-bridge">{id}</div>
  ),
}));
jest.mock('@/components/detail/video/VideoDetailView', () => ({
  VideoDetailView: ({ content }: { content: { title: string } }) => (
    <div data-testid="video-detail-view">{content.title}</div>
  ),
}));
jest.mock('@/components/detail/video/StoredVideoDetailBridge', () => ({
  StoredVideoDetailBridge: ({ id }: { id: string }) => (
    <div data-testid="stored-video-bridge">{id}</div>
  ),
}));

const mockGetArticleDetailContent = jest.fn();
jest.mock('@/lib/api/articles', () => ({
  getArticleDetailContent: (...args: unknown[]) =>
    mockGetArticleDetailContent(...args),
}));

const mockGetAllStoryDetailIds = jest.fn();
const mockGetStoryDetailContent = jest.fn();
jest.mock('@/lib/api/blogs', () => ({
  getAllStoryDetailIds: () => mockGetAllStoryDetailIds(),
  getStoryDetailContent: (...args: unknown[]) =>
    mockGetStoryDetailContent(...args),
}));

const mockGetPodcastDetailContent = jest.fn();
jest.mock('@/lib/api/podcast-detail-content', () => ({
  getPodcastDetailContent: (...args: unknown[]) =>
    mockGetPodcastDetailContent(...args),
}));

const mockGetAllDetailIds = jest.fn();
const mockGetDetailByTypeAndId = jest.fn();
jest.mock('@/lib/detail-content', () => ({
  getAllDetailIds: (...args: unknown[]) => mockGetAllDetailIds(...args),
  getDetailByTypeAndId: (...args: unknown[]) =>
    mockGetDetailByTypeAndId(...args),
}));

const mockGetAllGalleryDetailIds = jest.fn();
const mockGetGalleryDetailById = jest.fn();
jest.mock('@/lib/gallery-detail', () => ({
  getAllGalleryDetailIds: () => mockGetAllGalleryDetailIds(),
  getGalleryDetailById: (...args: unknown[]) =>
    mockGetGalleryDetailById(...args),
}));

const mockGetAllVideoDetailIds = jest.fn();
const mockGetVideoDetailById = jest.fn();
jest.mock('@/lib/video-detail', () => ({
  getAllVideoDetailIds: () => mockGetAllVideoDetailIds(),
  getVideoDetailById: (...args: unknown[]) => mockGetVideoDetailById(...args),
}));

jest.mock('@/lib/metadata/detail-page-metadata', () => ({
  buildArticleDetailMetadata: (id: string, c: { title: string }) => ({
    title: `article:${id}:${c.title}`,
  }),
  buildStoryDetailMetadata: (id: string, c: { title: string }) => ({
    title: `story:${id}:${c.title}`,
  }),
  buildPodcastDetailMetadata: (id: string, c: { title: string }) => ({
    title: `podcast:${id}:${c.title}`,
  }),
}));

import ArticleDetailPage, {
  generateMetadata as generateArticleMetadata,
} from './articles/[id]/page';
import StoryDetailPage, {
  generateMetadata as generateStoryMetadata,
  generateStaticParams as generateStoryParams,
} from './stories/[id]/page';
import ChangeDetailPage, {
  generateMetadata as generateChangeMetadata,
  generateStaticParams as generateChangeParams,
} from './change/[id]/page';
import GalleryDetailPage, {
  generateMetadata as generateGalleryMetadata,
  generateStaticParams as generateGalleryParams,
} from './gallery/[id]/page';
import MomentDetailPage, {
  generateMetadata as generateMomentMetadata,
} from './moments/[id]/page';
import PodcastDetailPage, {
  generateMetadata as generatePodcastMetadata,
} from './podcasts/[id]/page';
import VideoDetailPage, {
  generateMetadata as generateVideoMetadata,
  generateStaticParams as generateVideoParams,
} from './videos/[id]/page';

describe('App detail routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('handles ArticleDetailPage and metadata with token and missing content', async () => {
    mockCookies.mockResolvedValue({
      get: () => ({ value: '  tok-123  ' }),
    });
    mockGetArticleDetailContent.mockResolvedValueOnce({ title: 'A1' });
    await expect(
      generateArticleMetadata({ params: Promise.resolve({ id: '42?x=1' }) }),
    ).resolves.toEqual({ title: 'article:42:A1' });
    expect(mockGetArticleDetailContent).toHaveBeenCalledWith('42', {
      token: 'tok-123',
    });

    mockCookies.mockResolvedValue({
      get: () => undefined,
    });
    mockGetArticleDetailContent.mockResolvedValueOnce(null);
    await expect(
      generateArticleMetadata({ params: Promise.resolve({ id: '' }) }),
    ).resolves.toEqual({ title: 'Article not found' });

    mockCookies.mockRejectedValueOnce(new Error('no cookies'));
    mockGetArticleDetailContent.mockResolvedValueOnce(null);
    await expect(
      generateArticleMetadata({ params: Promise.resolve({ id: '99' }) }),
    ).resolves.toEqual({ title: 'Article not found' });

    const el = await ArticleDetailPage({
      params: Promise.resolve({ id: '55#top' }),
    });
    render(el);
    expect(screen.getByTestId('article-bridge')).toHaveTextContent('55');
  });

  it('handles StoryDetailPage, static params, and metadata', async () => {
    mockGetAllStoryDetailIds.mockResolvedValue(['1', '2']);
    await expect(generateStoryParams()).resolves.toEqual([
      { id: '1' },
      { id: '2' },
    ]);

    mockCookies.mockResolvedValue({ get: () => ({ value: '' }) });
    mockGetStoryDetailContent.mockResolvedValueOnce(null);
    await expect(
      generateStoryMetadata({ params: Promise.resolve({ id: 'missing' }) }),
    ).resolves.toEqual({ title: 'Story not found' });

    mockCookies.mockRejectedValueOnce(new Error('cookies unavailable'));
    mockGetStoryDetailContent.mockResolvedValueOnce({ title: 'Story One' });
    await expect(
      generateStoryMetadata({ params: Promise.resolve({ id: '10?tab=1' }) }),
    ).resolves.toEqual({ title: 'story:10:Story One' });

    const el = await StoryDetailPage({
      params: Promise.resolve({ id: '10#sec' }),
    });
    render(el);
    expect(screen.getByTestId('story-bridge')).toHaveTextContent('10');
  });

  it('handles ChangeDetailPage, static params, metadata, and notFound', async () => {
    mockGetAllDetailIds.mockReturnValue(['c1']);
    await expect(generateChangeParams()).resolves.toEqual([{ id: 'c1' }]);

    mockGetDetailByTypeAndId.mockReturnValueOnce(null);
    await expect(
      generateChangeMetadata({ params: Promise.resolve({ id: 'none' }) }),
    ).resolves.toEqual({ title: 'Story not found' });

    mockGetDetailByTypeAndId.mockReturnValueOnce({
      title: 'Change Title',
      description: 'Change Desc',
    });
    await expect(
      generateChangeMetadata({ params: Promise.resolve({ id: 'c1' }) }),
    ).resolves.toEqual({ title: 'Change Title', description: 'Change Desc' });

    mockGetDetailByTypeAndId.mockReturnValueOnce({ title: 'Change Title' });
    const el = await ChangeDetailPage({
      params: Promise.resolve({ id: 'c1' }),
    });
    render(el);
    expect(screen.getByTestId('detail-page-view')).toHaveTextContent(
      'Change Title',
    );

    mockGetDetailByTypeAndId.mockReturnValueOnce(null);
    await expect(
      ChangeDetailPage({ params: Promise.resolve({ id: 'missing' }) }),
    ).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('handles GalleryDetailPage static, stored media-, metadata, and notFound', async () => {
    mockGetAllGalleryDetailIds.mockReturnValue(['g1']);
    expect(generateGalleryParams()).toEqual([{ id: 'g1' }]);

    mockGetGalleryDetailById.mockReturnValueOnce(null);
    await expect(
      generateGalleryMetadata({
        params: Promise.resolve({ id: 'media-123' }),
      }),
    ).resolves.toEqual({ title: 'Media Gallery' });

    mockGetGalleryDetailById.mockReturnValueOnce(null);
    await expect(
      generateGalleryMetadata({ params: Promise.resolve({ id: 'other' }) }),
    ).resolves.toEqual({ title: 'Photo not found' });

    mockGetGalleryDetailById.mockReturnValueOnce({
      title: 'Gallery Title',
      description: 'Gallery Desc',
    });
    await expect(
      generateGalleryMetadata({ params: Promise.resolve({ id: 'g1' }) }),
    ).resolves.toEqual({ title: 'Gallery Title', description: 'Gallery Desc' });

    mockGetGalleryDetailById.mockReturnValueOnce({ title: 'Gallery Title' });
    const el1 = await GalleryDetailPage({
      params: Promise.resolve({ id: 'g1' }),
    });
    render(el1);
    expect(screen.getByTestId('gallery-detail-view')).toHaveTextContent(
      'Gallery Title',
    );

    mockGetGalleryDetailById.mockReturnValueOnce(null);
    const el2 = await GalleryDetailPage({
      params: Promise.resolve({ id: 'media-99' }),
    });
    render(el2);
    expect(screen.getByTestId('stored-gallery-bridge')).toHaveTextContent(
      'media-99',
    );

    mockGetGalleryDetailById.mockReturnValueOnce(null);
    await expect(
      GalleryDetailPage({ params: Promise.resolve({ id: 'unknown' }) }),
    ).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('handles MomentDetailPage and metadata', async () => {
    mockGetDetailByTypeAndId.mockReturnValueOnce(null);
    await expect(
      generateMomentMetadata({ params: Promise.resolve({ id: 'm0' }) }),
    ).resolves.toEqual({ title: 'Reel' });

    mockGetDetailByTypeAndId.mockReturnValueOnce({
      title: 'Reel Title',
      description: 'Reel Desc',
    });
    await expect(
      generateMomentMetadata({ params: Promise.resolve({ id: 'm1?x=1' }) }),
    ).resolves.toEqual({ title: 'Reel Title', description: 'Reel Desc' });

    const el = await MomentDetailPage({
      params: Promise.resolve({ id: 'm1#frag' }),
    });
    render(el);
    expect(screen.getByTestId('moment-bridge')).toHaveTextContent('m1');
  });

  it('handles PodcastDetailPage and metadata', async () => {
    mockGetPodcastDetailContent.mockResolvedValueOnce(null);
    await expect(
      generatePodcastMetadata({ params: Promise.resolve({ id: 'p0' }) }),
    ).resolves.toEqual({ title: 'Podcast episode' });

    mockGetPodcastDetailContent.mockResolvedValueOnce({ title: 'Ep 1' });
    await expect(
      generatePodcastMetadata({ params: Promise.resolve({ id: 'p1?a=1' }) }),
    ).resolves.toEqual({ title: 'podcast:p1:Ep 1' });

    const el = await PodcastDetailPage({
      params: Promise.resolve({ id: 'p1#top' }),
    });
    render(el);
    expect(screen.getByTestId('podcast-bridge')).toHaveTextContent('p1');
  });

  it('handles VideoDetailPage static, stored media-, metadata, and notFound', async () => {
    mockGetAllVideoDetailIds.mockReturnValue(['v1']);
    expect(generateVideoParams()).toEqual([{ id: 'v1' }]);

    mockGetVideoDetailById.mockReturnValueOnce(null);
    await expect(
      generateVideoMetadata({ params: Promise.resolve({ id: 'media-7' }) }),
    ).resolves.toEqual({ title: 'Video Media' });

    mockGetVideoDetailById.mockReturnValueOnce(null);
    await expect(
      generateVideoMetadata({ params: Promise.resolve({ id: 'none' }) }),
    ).resolves.toEqual({ title: 'Video not found' });

    mockGetVideoDetailById.mockReturnValueOnce({
      title: 'Video Title',
      description: 'Video Desc',
    });
    await expect(
      generateVideoMetadata({ params: Promise.resolve({ id: 'v1' }) }),
    ).resolves.toEqual({ title: 'Video Title', description: 'Video Desc' });

    mockGetVideoDetailById.mockReturnValueOnce({ title: 'Video Title' });
    const el1 = await VideoDetailPage({
      params: Promise.resolve({ id: 'v1' }),
    });
    render(el1);
    expect(screen.getByTestId('video-detail-view')).toHaveTextContent(
      'Video Title',
    );

    mockGetVideoDetailById.mockReturnValueOnce(null);
    const el2 = await VideoDetailPage({
      params: Promise.resolve({ id: 'media-7' }),
    });
    render(el2);
    expect(screen.getByTestId('stored-video-bridge')).toHaveTextContent(
      'media-7',
    );

    mockGetVideoDetailById.mockReturnValueOnce(null);
    await expect(
      VideoDetailPage({ params: Promise.resolve({ id: 'bad' }) }),
    ).rejects.toThrow('NEXT_NOT_FOUND');
  });
});
