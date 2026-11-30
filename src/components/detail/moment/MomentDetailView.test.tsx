import { fireEvent, render, screen, waitFor } from '@testing-library/react';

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

jest.mock('./DetailHeroMoment', () => ({
  DetailHeroMoment: ({ onPlay }: { onPlay?: () => void }) => (
    <button type="button" onClick={() => onPlay?.()}>
      play video
    </button>
  ),
}));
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

  it('shows live counts and liked state without recording a view on open', async () => {
    render(<MomentDetailView content={reelContent()} />);

    expect(
      await screen.findByRole('button', { name: /^Unlike reel$/i }),
    ).toBeInTheDocument();
    expect(screen.getByText('11 Views')).toBeInTheDocument();
    expect(screen.getByText('4 Likes')).toBeInTheDocument();
    expect(mockRecordView).not.toHaveBeenCalled();
  });

  it('records a view every time the video plays and updates the count', async () => {
    render(<MomentDetailView content={reelContent()} />);
    await screen.findByText('11 Views');

    mockRecordView.mockResolvedValueOnce({ reel_id: 'reel-1', view_count: 12 });
    fireEvent.click(screen.getByRole('button', { name: 'play video' }));
    await screen.findByText('12 Views');

    mockRecordView.mockResolvedValueOnce({ reel_id: 'reel-1', view_count: 13 });
    fireEvent.click(screen.getByRole('button', { name: 'play video' }));
    await screen.findByText('13 Views');

    expect(mockRecordView).toHaveBeenCalledTimes(2);
    expect(mockRecordView).toHaveBeenCalledWith('reel-1');
  });

  it('skips view recording for management previews', async () => {
    mockSearchParams.set('from', 'management');
    render(<MomentDetailView content={reelContent()} />);

    await waitFor(() => expect(mockFetchEngagement).toHaveBeenCalled());
    fireEvent.click(screen.getByRole('button', { name: 'play video' }));
    expect(mockRecordView).not.toHaveBeenCalled();
  });

  it('does not call the API for static (non-API) reels', () => {
    render(
      <MomentDetailView content={reelContent({ enableReelEngagement: false })} />,
    );

    expect(screen.getByText('10 Views')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'play video' }));
    expect(mockRecordView).not.toHaveBeenCalled();
    expect(mockFetchEngagement).not.toHaveBeenCalled();
  });
});
