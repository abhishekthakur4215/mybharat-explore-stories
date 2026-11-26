import { render, screen, waitFor } from '@testing-library/react';

import { MomentDetailView } from '@/components/detail/moment/MomentDetailView';
import { fetchReelEngagement, recordReelView } from '@/lib/api/reels';
import type { DetailPageContent } from '@/types/detail';

const mockSearchParams = new URLSearchParams();

jest.mock('next/navigation', () => ({
  useSearchParams: () => mockSearchParams,
}));

jest.mock('@/lib/api/reels', () => ({
  recordReelView: jest.fn(),
  fetchReelEngagement: jest.fn(),
  likeReel: jest.fn(),
  unlikeReel: jest.fn(),
}));

jest.mock('./DetailHeroMoment', () => ({ DetailHeroMoment: () => null }));
jest.mock('./DetailMomentRelated', () => ({ DetailMomentRelated: () => null }));
jest.mock('@/components/detail/shared/DetailBreadcrumb', () => ({
  DetailBreadcrumb: () => null,
}));

const mockRecordView = recordReelView as jest.Mock;
const mockFetchEngagement = fetchReelEngagement as jest.Mock;

function reelContent(overrides: Partial<DetailPageContent> = {}): DetailPageContent {
  return {
    id: 'reel-1',
    type: 'moment',
    typeLabel: 'Reel',
    tag: 'Sports',
    title: 'A reel',
    description: 'Short',
    body: ['Short'],
    author: 'Asha',
    location: 'Delhi',
    date: '1 Nov 2026',
    likes: '2',
    views: '10',
    imageSrc: '',
    imageAlt: 'A reel',
    relatedIds: [],
    status: 'PUBLISHED',
    enableReelEngagement: true,
    ...overrides,
  } as DetailPageContent;
}

describe('MomentDetailView reel engagement', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    window.sessionStorage.clear();
    mockSearchParams.delete('from');
    mockRecordView.mockResolvedValue({ reel_id: 'reel-1', view_count: 11 });
    mockFetchEngagement.mockResolvedValue({
      reel_id: 'reel-1',
      view_count: 11,
      like_count: 4,
      liked_by_me: true,
    });
  });

  it('records a view once, then shows live counts and liked state', async () => {
    render(<MomentDetailView content={reelContent()} />);

    expect(
      await screen.findByRole('button', { name: /^Unlike reel$/i }),
    ).toBeInTheDocument();
    expect(screen.getByText('11 Views')).toBeInTheDocument();
    expect(screen.getByText('4 Likes')).toBeInTheDocument();
    expect(mockRecordView).toHaveBeenCalledTimes(1);
    expect(mockRecordView).toHaveBeenCalledWith('reel-1');
  });

  it('does not record a second view in the same session', async () => {
    const { unmount } = render(<MomentDetailView content={reelContent()} />);
    await screen.findByText('11 Views');
    unmount();

    render(<MomentDetailView content={reelContent()} />);
    await waitFor(() => expect(mockFetchEngagement).toHaveBeenCalledTimes(2));
    expect(mockRecordView).toHaveBeenCalledTimes(1);
  });

  it('skips view recording for management previews', async () => {
    mockSearchParams.set('from', 'management');
    render(<MomentDetailView content={reelContent()} />);

    await waitFor(() => expect(mockFetchEngagement).toHaveBeenCalled());
    expect(mockRecordView).not.toHaveBeenCalled();
  });

  it('does not call the API for static (non-API) reels', () => {
    render(
      <MomentDetailView content={reelContent({ enableReelEngagement: false })} />,
    );

    expect(screen.getByText('10 Views')).toBeInTheDocument();
    expect(mockRecordView).not.toHaveBeenCalled();
    expect(mockFetchEngagement).not.toHaveBeenCalled();
  });
});
