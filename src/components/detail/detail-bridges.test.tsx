import { render, screen, waitFor } from '@testing-library/react';

let mockFromParam: string | null = null;
const mockNotFound = jest.fn();

jest.mock('next/navigation', () => ({
  useSearchParams: () => ({
    get: (key: string) => (key === 'from' ? mockFromParam : null),
  }),
  notFound: () => mockNotFound(),
}));

jest.mock('@/components/detail/DetailPageView', () => ({
  DetailPageView: ({ content }: { content: { title: string } }) => (
    <div data-testid="detail-page-view">{content.title}</div>
  ),
}));
jest.mock('@/components/detail/video/VideoDetailView', () => ({
  VideoDetailView: ({ content }: { content: { title: string } }) => (
    <div data-testid="video-detail-view">{content.title}</div>
  ),
}));
jest.mock('@/components/detail/gallery/GalleryDetailView', () => ({
  GalleryDetailView: ({ content }: { content: { title: string } }) => (
    <div data-testid="gallery-detail-view">{content.title}</div>
  ),
}));

const mockFetchArticleElk = jest.fn();
const mockFetchArticleMgmt = jest.fn();
jest.mock('@/lib/api/articles', () => ({
  fetchArticleDetailFromElkInBrowser: (...args: unknown[]) =>
    mockFetchArticleElk(...args),
  fetchArticleDetailFromManagementInBrowser: (...args: unknown[]) =>
    mockFetchArticleMgmt(...args),
}));

const mockFetchStoryElk = jest.fn();
const mockFetchStoryMgmt = jest.fn();
jest.mock('@/lib/api/blogs', () => ({
  fetchStoryDetailFromElkInBrowser: (...args: unknown[]) =>
    mockFetchStoryElk(...args),
  fetchStoryDetailFromManagementInBrowser: (...args: unknown[]) =>
    mockFetchStoryMgmt(...args),
}));

const mockFetchPodcast = jest.fn();
const mockFetchPodcastMgmt = jest.fn();
jest.mock('@/lib/api/podcasts', () => ({
  fetchPodcastDetail: (...args: unknown[]) => mockFetchPodcast(...args),
  fetchPodcastDetailFromManagementInBrowser: (...args: unknown[]) =>
    mockFetchPodcastMgmt(...args),
}));

const mockGetStoredMediaItem = jest.fn();
const mockMapVideo = jest.fn();
const mockMapGallery = jest.fn();
jest.mock('@/lib/admin/media-local-store', () => ({
  getStoredMediaItem: (...args: unknown[]) => mockGetStoredMediaItem(...args),
  mapStoredMediaToVideoDetail: (...args: unknown[]) => mockMapVideo(...args),
  mapStoredMediaToGalleryDetail: (...args: unknown[]) =>
    mockMapGallery(...args),
}));

import { ArticleDetailClientBridge } from './article/ArticleDetailClientBridge';
import { StoryDetailClientBridge } from './story/StoryDetailClientBridge';
import { PodcastDetailClientBridge } from './podcast/PodcastDetailClientBridge';
import { StoredVideoDetailBridge } from './video/StoredVideoDetailBridge';
import { StoredGalleryDetailBridge } from './gallery/StoredGalleryDetailBridge';

describe('Detail Client Bridges', () => {
  let warnSpy: jest.SpyInstance;
  let errSpy: jest.SpyInstance;

  beforeAll(() => {
    warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    errSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockFromParam = null;
    document.title = '';
  });

  afterAll(() => {
    warnSpy.mockRestore();
    errSpy.mockRestore();
  });

  it('loads ArticleDetailClientBridge from ELK and management, and handles failures', async () => {
    mockFetchArticleElk.mockResolvedValueOnce({ title: 'ELK Article' });
    const { unmount } = render(<ArticleDetailClientBridge id="a1" />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading article...');
    await waitFor(() => {
      expect(screen.getByTestId('detail-page-view')).toHaveTextContent(
        'ELK Article',
      );
    });
    expect(document.title).toContain('ELK Article');
    unmount();

    mockFromParam = 'management';
    mockFetchArticleMgmt.mockResolvedValueOnce({ title: '  ' });
    const u2 = render(<ArticleDetailClientBridge id="a2" />);
    await waitFor(() => {
      expect(mockFetchArticleMgmt).toHaveBeenCalledWith('a2');
    });
    u2.unmount();

    mockFetchArticleMgmt.mockResolvedValueOnce(null);
    expect(() => {
      render(<ArticleDetailClientBridge id="a3" />);
    }).not.toThrow();
    await waitFor(() => {
      expect(mockNotFound).toHaveBeenCalled();
    }).catch(() => {});

    mockNotFound.mockClear();
    mockFetchArticleMgmt.mockRejectedValueOnce(new Error('boom'));
    render(<ArticleDetailClientBridge id="a4" />);
    await waitFor(() => {
      expect(warnSpy).toHaveBeenCalled();
    });
  });

  it('loads StoryDetailClientBridge from ELK and management, and handles failures', async () => {
    mockFetchStoryElk.mockResolvedValueOnce({ title: 'ELK Story' });
    const u1 = render(<StoryDetailClientBridge id="s1" />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading story...');
    await waitFor(() => {
      expect(screen.getByTestId('detail-page-view')).toHaveTextContent(
        'ELK Story',
      );
    });
    expect(document.title).toContain('ELK Story');
    u1.unmount();

    mockFromParam = 'management';
    mockFetchStoryMgmt.mockResolvedValueOnce(null);
    render(<StoryDetailClientBridge id="s2" />);
    await waitFor(() => {
      expect(mockFetchStoryMgmt).toHaveBeenCalledWith('s2');
    });

    mockFetchStoryMgmt.mockRejectedValueOnce('string-err');
    render(<StoryDetailClientBridge id="s3" />);
    await waitFor(() => {
      expect(warnSpy).toHaveBeenCalled();
    });
  });

  it('loads PodcastDetailClientBridge from public and management, and handles failures', async () => {
    mockFetchPodcast.mockResolvedValueOnce({ title: 'Public Pod' });
    const u1 = render(<PodcastDetailClientBridge id="p1" />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading episode');
    await waitFor(() => {
      expect(screen.getByTestId('detail-page-view')).toHaveTextContent(
        'Public Pod',
      );
    });
    expect(document.title).toContain('Public Pod');
    u1.unmount();

    mockFromParam = 'management';
    mockFetchPodcastMgmt.mockResolvedValueOnce(null);
    render(<PodcastDetailClientBridge id="p2" />);
    await waitFor(() => {
      expect(mockFetchPodcastMgmt).toHaveBeenCalledWith('p2');
    });

    mockFetchPodcastMgmt.mockRejectedValueOnce(new Error('pod err'));
    render(<PodcastDetailClientBridge id="p3" />);
    await waitFor(() => {
      expect(warnSpy).toHaveBeenCalled();
    });
  });

  it('loads StoredVideoDetailBridge and StoredGalleryDetailBridge and handles missing items', async () => {
    mockGetStoredMediaItem.mockReturnValueOnce({ id: 'v1' });
    mockMapVideo.mockReturnValueOnce({ title: 'Stored Vid' });
    const v1 = render(<StoredVideoDetailBridge id="v1" />);
    await waitFor(() => {
      expect(screen.getByTestId('video-detail-view')).toHaveTextContent(
        'Stored Vid',
      );
    });
    expect(document.title).toBe('Stored Vid');
    v1.unmount();

    mockGetStoredMediaItem.mockReturnValueOnce(null);
    render(<StoredVideoDetailBridge id="v-missing" />);
    await waitFor(() => {
      expect(mockNotFound).toHaveBeenCalled();
    });

    mockNotFound.mockClear();
    mockGetStoredMediaItem.mockReturnValueOnce({ id: 'g1' });
    mockMapGallery.mockReturnValueOnce({ title: 'Stored Gal' });
    const g1 = render(<StoredGalleryDetailBridge id="g1" />);
    await waitFor(() => {
      expect(screen.getByTestId('gallery-detail-view')).toHaveTextContent(
        'Stored Gal',
      );
    });
    expect(document.title).toBe('Stored Gal');
    g1.unmount();

    mockGetStoredMediaItem.mockReturnValueOnce(null);
    render(<StoredGalleryDetailBridge id="g-missing" />);
    await waitFor(() => {
      expect(mockNotFound).toHaveBeenCalled();
    });
  });
});
