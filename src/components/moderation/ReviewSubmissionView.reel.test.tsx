import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { ReviewSubmissionView } from '@/components/moderation/ReviewSubmissionView';
import { AppProvider } from '@/contexts/context';
import { ModerationDecisionsProvider } from '@/contexts/ModerationDecisionsContext';
import { changeReelModerationStatus } from '@/lib/api/reel-moderation';
import { fetchReel } from '@/lib/api/reels';
import { clearAuthToken, setAuthToken } from '@/test-utils/cookies';

const push = jest.fn();

jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push,
    replace: jest.fn(),
    back: jest.fn(),
    prefetch: jest.fn(),
    refresh: jest.fn(),
  }),
  usePathname: () => '/review-submission/reel/9',
  useSearchParams: () => new URLSearchParams('from=pending'),
}));

jest.mock('@/services/user.service', () => ({
  getYouthProfile: jest.fn().mockResolvedValue(null),
}));

jest.mock('@/lib/api/reels', () => ({
  fetchReel: jest.fn(),
  isReelsApiConfigured: jest.fn().mockReturnValue(true),
}));

jest.mock('@/lib/api/reel-moderation', () => ({
  changeReelModerationStatus: jest.fn().mockResolvedValue('ok'),
}));

describe('ReviewSubmissionView reel detail', () => {
  beforeEach(() => {
    setAuthToken('tok');
    push.mockReset();
    (fetchReel as jest.Mock).mockResolvedValue({
      id: '9',
      title: 'Campus moment',
      description: 'A short reel',
      status: 'PENDING',
      thumbnail_url: 'https://cdn.test/thumb.jpg',
      video_url: 'https://cdn.test/reel.mp4',
      video_source: 'UPLOAD',
      creator_name: 'Riya',
      category_name: 'Volunteering',
    });
    (changeReelModerationStatus as jest.Mock).mockResolvedValue('ok');
  });

  afterEach(() => {
    clearAuthToken();
  });

  it('loads reel detail via fetch-reel and approves with update-reel', async () => {
    render(
      <AppProvider>
        <ModerationDecisionsProvider>
          <ReviewSubmissionView contentType="reel" id="9" />
        </ModerationDecisionsProvider>
      </AppProvider>,
    );

    expect(await screen.findByText('Campus moment')).toBeInTheDocument();
    expect(fetchReel).toHaveBeenCalledWith('9');
    expect(screen.getAllByText('Riya').length).toBeGreaterThan(0);
    expect(screen.getByText('Pending')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));

    await waitFor(() => {
      expect(changeReelModerationStatus).toHaveBeenCalledWith({
        id: '9',
        status: 'PUBLISHED',
      });
    });
  });

  it('rejects a reel with REJECTED status', async () => {
    render(
      <AppProvider>
        <ModerationDecisionsProvider>
          <ReviewSubmissionView contentType="reel" id="9" />
        </ModerationDecisionsProvider>
      </AppProvider>,
    );

    expect(await screen.findByText('Campus moment')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Reject$/i }));

    await waitFor(() => {
      expect(changeReelModerationStatus).toHaveBeenCalledWith({
        id: '9',
        status: 'REJECTED',
      });
    });
  });
});
