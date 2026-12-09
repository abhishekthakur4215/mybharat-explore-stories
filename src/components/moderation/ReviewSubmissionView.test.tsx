import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { ReviewSubmissionView } from '@/components/moderation/ReviewSubmissionView';
import { AppProvider } from '@/contexts/context';
import { ModerationDecisionsProvider } from '@/contexts/ModerationDecisionsContext';
import { getArticle } from '@/lib/api/articles';
import {
  getStoredMediaItem,
  saveStoredMediaItem,
} from '@/lib/admin/media-local-store';
import { getYouthProfile } from '@/services/user.service';
import { setAuthToken, clearAuthToken } from '@/test-utils/cookies';

jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    prefetch: jest.fn(),
    refresh: jest.fn(),
  }),
  usePathname: () => '/review-submission/article/27',
  useSearchParams: () => new URLSearchParams('from=pending'),
}));

jest.mock('@/services/user.service', () => ({
  getYouthProfile: jest.fn(),
}));

jest.mock('@/lib/api/articles', () => ({
  getArticle: jest.fn(),
}));

const profileState = 'Profile Only State';
const profileDistrict = 'Profile Only District';

function renderReview() {
  return render(
    <AppProvider>
      <ModerationDecisionsProvider>
        <ReviewSubmissionView contentType="article" id="27" />
      </ModerationDecisionsProvider>
    </AppProvider>,
  );
}

describe('ReviewSubmissionView', () => {
  beforeEach(() => {
    setAuthToken('moderator-token');
    localStorage.clear();
    (getYouthProfile as jest.Mock).mockResolvedValue({
      id: 7,
      first_name: 'Aishwarya',
      last_name: 'Singh',
      state: profileState,
      district: profileDistrict,
      city: profileDistrict,
    });
  });

  afterEach(() => {
    clearAuthToken();
  });

  it('shows a fetching message and does not use the youth profile location', async () => {
    (getArticle as jest.Mock).mockImplementation(() => new Promise(() => {}));

    renderReview();

    expect(
      await screen.findByText('Fetching submission details…'),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(getYouthProfile).toHaveBeenCalled();
    });
    expect(screen.queryByText(profileState)).not.toBeInTheDocument();
    expect(screen.queryByText(profileDistrict)).not.toBeInTheDocument();
    expect(screen.queryByText('India')).not.toBeInTheDocument();
  });

  it('shows submission fields after load, still without the youth profile location', async () => {
    (getArticle as jest.Mock).mockResolvedValue({
      id: 'article-27',
      article_id: 27,
      title: 'A Journey of Community Leadership',
      article_status: 3,
      authorName: 'Story Author',
      content: '<p>Body</p>',
    });

    renderReview();

    expect(
      await screen.findByText('A Journey of Community Leadership'),
    ).toBeInTheDocument();
    expect(screen.getByText('Story Author')).toBeInTheDocument();
    expect(screen.queryByText(profileState)).not.toBeInTheDocument();
    expect(screen.queryByText(profileDistrict)).not.toBeInTheDocument();
  });

  it('previews and approves a browser-local Media submission', async () => {
    const media = saveStoredMediaItem({
      mediaType: 'image_gallery',
      title: 'Local review gallery',
      description: 'Photos from a community event',
      categories: ['Community'],
      files: [{ id: 'media-file-1', name: 'event.jpg', sizeLabel: '1 MB' }],
      creatorName: 'Rohan Patel',
      creatorType: 'Volunteer',
      state: 'Gujarat',
      district: 'Ahmedabad',
      publishDate: '2026-12-08',
      status: 'Pending',
      authorUserId: '42',
    });

    render(
      <AppProvider>
        <ModerationDecisionsProvider>
          <ReviewSubmissionView contentType="media" id={media.id} />
        </ModerationDecisionsProvider>
      </AppProvider>,
    );

    expect(await screen.findAllByText('Local review gallery')).not.toHaveLength(
      0,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));

    await waitFor(() => {
      expect(getStoredMediaItem(media.id)?.status).toBe('Published');
    });
  });
});
