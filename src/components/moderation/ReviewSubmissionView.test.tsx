import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { ReviewSubmissionView } from '@/components/moderation/ReviewSubmissionView';
import { AppProvider } from '@/contexts/context';
import { ModerationDecisionsProvider } from '@/contexts/ModerationDecisionsContext';
import {
  getStoredMediaItem,
  saveStoredMediaItem,
} from '@/lib/admin/media-local-store';
import { getArticle } from '@/lib/api/articles';
import {
  fetchWrittenStoryDetails,
  isBlogWpApiConfigured,
} from '@/lib/api/blog-moderation';
import {
  changePodcastModerationStatus,
  fetchPodcastModerationDetail,
  PODCAST_MODERATION_STATUS,
} from '@/lib/api/podcast-moderation';
import { fetchPodcastDetail } from '@/lib/api/podcasts';
import { changeReelModerationStatus } from '@/lib/api/reel-moderation';
import { fetchReel, isReelsApiConfigured } from '@/lib/api/reels';
import { applyWrittenModerationAction } from '@/lib/moderation/apply-written-action';
import { getYouthProfile } from '@/services/user.service';
import { setAuthToken, clearAuthToken } from '@/test-utils/cookies';

const mockPush = jest.fn();
let mockSearchQuery = 'from=pending';

jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: jest.fn(),
    back: jest.fn(),
    prefetch: jest.fn(),
    refresh: jest.fn(),
  }),
  usePathname: () => '/review-submission/article/27',
  useSearchParams: () => new URLSearchParams(mockSearchQuery),
}));

jest.mock('@/services/user.service', () => ({
  getYouthProfile: jest.fn(),
}));

jest.mock('@/lib/api/articles', () => ({
  getArticle: jest.fn(),
}));

jest.mock('@/lib/api/blog-moderation', () => ({
  fetchWrittenStoryDetails: jest.fn(),
  isBlogWpApiConfigured: jest.fn(() => true),
}));

jest.mock('@/lib/api/podcast-moderation', () => ({
  changePodcastModerationStatus: jest.fn(),
  fetchPodcastModerationDetail: jest.fn(),
  PODCAST_MODERATION_STATUS: { published: 1, rejected: 2 },
}));

jest.mock('@/lib/api/podcasts', () => ({
  fetchPodcastDetail: jest.fn(),
}));

jest.mock('@/lib/api/reel-moderation', () => ({
  changeReelModerationStatus: jest.fn(),
}));

jest.mock('@/lib/api/reels', () => ({
  fetchReel: jest.fn(),
  isReelsApiConfigured: jest.fn(() => true),
}));

jest.mock('@/lib/moderation/apply-written-action', () => ({
  applyWrittenModerationAction: jest.fn(),
}));

jest.mock('@/lib/id-crypto/route-id', () => ({
  resolveArticleRouteId: jest.fn((raw: string) => {
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? Math.trunc(n) : 0;
  }),
  resolveBlogRouteId: jest.fn((raw: string) => {
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? Math.trunc(n) : 0;
  }),
}));

const profileState = 'Profile Only State';
const profileDistrict = 'Profile Only District';

function renderReview(contentType = 'article', id = '27') {
  return render(
    <AppProvider>
      <ModerationDecisionsProvider>
        <ReviewSubmissionView contentType={contentType} id={id} />
      </ModerationDecisionsProvider>
    </AppProvider>,
  );
}

describe('ReviewSubmissionView', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSearchQuery = 'from=pending';
    setAuthToken('moderator-token');
    localStorage.clear();
    (isBlogWpApiConfigured as jest.Mock).mockReturnValue(true);
    (isReelsApiConfigured as jest.Mock).mockReturnValue(true);
    (applyWrittenModerationAction as jest.Mock).mockResolvedValue(undefined);
    (changePodcastModerationStatus as jest.Mock).mockResolvedValue(undefined);
    (changeReelModerationStatus as jest.Mock).mockResolvedValue(undefined);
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

  it('previews, approves, rejects, and handles missing local Media submissions', async () => {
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

    const { unmount } = renderReview('media', media.id);

    expect(
      await screen.findAllByText('Local review gallery'),
    ).not.toHaveLength(0);
    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));

    await waitFor(() => {
      expect(getStoredMediaItem(media.id)?.status).toBe('Published');
    });
    unmount();

    const media2 = saveStoredMediaItem({
      mediaType: 'video_gallery',
      title: 'Local reject video',
      description: 'Video description',
      categories: ['Education'],
      files: [{ id: 'media-file-2', name: 'clip.mp4', sizeLabel: '2 MB' }],
      creatorName: 'Ananya',
      creatorType: 'Volunteer',
      state: 'Kerala',
      district: 'Kochi',
      publishDate: '2026-12-09',
      status: 'Pending',
      authorUserId: '42',
    });

    renderReview('media', media2.id);
    expect(await screen.findAllByText('Local reject video')).not.toHaveLength(0);
    fireEvent.click(await screen.findByRole('button', { name: 'Reject' }));

    await waitFor(() => {
      expect(getStoredMediaItem(media2.id)?.status).toBe('Rejected');
    });
  });

  it('handles approve/reject errors when a loaded Media submission is cleared mid-review', async () => {
    const media = saveStoredMediaItem({
      mediaType: 'image_gallery',
      title: 'Ephemeral gallery',
      description: 'Desc',
      categories: ['Community'],
      files: [],
      creatorName: 'Mira',
      creatorType: 'Youth',
      state: 'Assam',
      district: 'Kamrup',
      publishDate: '2026-12-10',
      status: 'Pending',
      authorUserId: '7',
    });

    renderReview('media', media.id);
    expect(await screen.findAllByText('Ephemeral gallery')).not.toHaveLength(0);

    localStorage.clear();
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(
      await screen.findByText('Failed to approve submission. Please try again.'),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
    expect(
      await screen.findByText('Failed to reject submission. Please try again.'),
    ).toBeInTheDocument();
  });

  it('handles media not found and Unpublished view-only status', async () => {
    const rMissing = renderReview('media', 'missing-media-id');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Media submission not found in this browser.',
    );
    rMissing.unmount();

    const unpublished = saveStoredMediaItem({
      mediaType: 'image_gallery',
      title: 'Already moderated gallery',
      description: 'Desc',
      categories: ['Culture'],
      files: [],
      creatorName: 'Dev',
      creatorType: 'Youth',
      state: 'Goa',
      district: 'North Goa',
      publishDate: '2026-12-10',
      status: 'Unpublished',
      authorUserId: '7',
    });
    mockSearchQuery = 'from=approved';
    renderReview('media', unpublished.id);
    expect(
      await screen.findByRole('heading', { name: 'View Submission' }),
    ).toBeInTheDocument();
  });

  it('covers written story loading errors, approval, rejection, and queue breadcrumbs', async () => {
    (isBlogWpApiConfigured as jest.Mock).mockReturnValueOnce(false);
    const { unmount } = renderReview('written', '15');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'WordPress blog API is not configured.',
    );
    unmount();

    const rBadId = renderReview('written', '0');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Blog details not found for this submission.',
    );
    rBadId.unmount();

    (fetchWrittenStoryDetails as jest.Mock).mockResolvedValueOnce(null);
    const rNull = renderReview('written', '15');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Blog details not found for this submission.',
    );
    rNull.unmount();

    (fetchWrittenStoryDetails as jest.Mock).mockResolvedValue({
      content: {
        id: '15',
        type: 'story',
        title: 'Written Story Sample',
        author: 'Kiran',
        date: '2026-12-01',
        imageSrc: '',
        imageAlt: '',
        body: ['Paragraph'],
      },
      meta: {
        id: 'written-15',
        sourceId: '15',
        title: 'Written Story Sample',
        contentType: 'written',
        typeLabel: 'Written Story',
        submittedBy: 'Kiran',
        userType: 'Youth',
        state: 'Bihar',
        district: 'Patna',
        dateLabel: '2026-12-01',
        queue: 'pending',
        published: false,
        reviewHref: '/review-submission/written/15',
      },
    });

    const rPending = renderReview('written', '15');
    expect(await screen.findByText('Pending')).toBeInTheDocument();
    (applyWrittenModerationAction as jest.Mock).mockRejectedValueOnce(
      new Error('approve fail'),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(
      await screen.findByText('Failed to approve submission. Please try again.'),
    ).toBeInTheDocument();

    (applyWrittenModerationAction as jest.Mock).mockResolvedValueOnce(undefined);
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/approved-submissions');
    });
    rPending.unmount();

    const rPendingReject = renderReview('written', '15');
    expect(await screen.findByText('Pending')).toBeInTheDocument();
    (applyWrittenModerationAction as jest.Mock).mockRejectedValueOnce(
      new Error('reject fail'),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
    expect(
      await screen.findByText('Failed to reject submission. Please try again.'),
    ).toBeInTheDocument();

    (applyWrittenModerationAction as jest.Mock).mockResolvedValueOnce(undefined);
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/pending-submissions');
    });
    rPendingReject.unmount();

    mockSearchQuery = 'from=approved';
    (fetchWrittenStoryDetails as jest.Mock).mockResolvedValueOnce({
      content: {
        id: '15',
        type: 'story',
        title: 'Unpublished Written Story',
        author: 'Kiran',
        date: '2026-12-01',
        imageSrc: '',
        imageAlt: '',
        body: [],
      },
      meta: {
        id: 'written-15',
        sourceId: '15',
        title: 'Unpublished Written Story',
        contentType: 'written',
        typeLabel: 'Written Story',
        submittedBy: 'Kiran',
        userType: 'Youth',
        dateLabel: '2026-12-01',
        queue: 'approved',
        published: false,
        reviewHref: '/review-submission/written/15',
      },
    });
    const rUnpub = renderReview('written', '15');
    expect(
      await screen.findByText('Approved (unpublished)'),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole('link', { name: 'Approved submissions' }).length,
    ).toBeGreaterThanOrEqual(2);
    rUnpub.unmount();

    mockSearchQuery = 'from=featured';
    (fetchWrittenStoryDetails as jest.Mock).mockResolvedValueOnce({
      content: {
        id: '15',
        type: 'story',
        title: 'Featured Written Story',
        author: 'Kiran',
        date: '2026-12-01',
        imageSrc: '',
        imageAlt: '',
        body: [],
      },
      meta: {
        id: 'written-15',
        sourceId: '15',
        title: 'Featured Written Story',
        contentType: 'written',
        typeLabel: 'Written Story',
        submittedBy: 'Kiran',
        userType: 'Youth',
        dateLabel: '2026-12-01',
        queue: 'featured',
        published: true,
        reviewHref: '/review-submission/written/15',
      },
    });
    const rFeat = renderReview('written', '15');
    expect(await screen.findByText('Featured')).toBeInTheDocument();
    expect(
      screen.getAllByRole('link', { name: 'Featured content' }).length,
    ).toBeGreaterThanOrEqual(2);
    rFeat.unmount();
  });

  it('covers podcast admin detail, public fallback, not-found, and actions', async () => {
    (fetchPodcastModerationDetail as jest.Mock).mockResolvedValueOnce({
      content: {
        id: 'p-1',
        type: 'podcast',
        title: 'Admin Podcast Title',
        author: 'Host A',
        date: '2026-12-05',
        imageSrc: '',
        imageAlt: '',
        body: [],
      },
      meta: {
        id: 'podcast-p-1',
        sourceId: 'p-1',
        title: 'Admin Podcast Title',
        contentType: 'podcast',
        typeLabel: 'Podcast',
        submittedBy: 'Host A',
        userType: 'Youth',
        dateLabel: '2026-12-05',
        queue: 'pending',
        published: false,
        statusDisplay: 'Pending',
        reviewHref: '/review-submission/podcast/p-1',
      },
    });

    const rAdmin = renderReview('podcast', 'p-1');
    expect(
      (await screen.findAllByText('Admin Podcast Title')).length,
    ).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() => {
      expect(changePodcastModerationStatus).toHaveBeenCalledWith({
        postId: 'p-1',
        status: PODCAST_MODERATION_STATUS.published,
      });
    });
    rAdmin.unmount();

    mockSearchQuery = '';
    (fetchPodcastModerationDetail as jest.Mock).mockRejectedValueOnce(
      new Error('no admin'),
    );
    (fetchPodcastDetail as jest.Mock).mockResolvedValueOnce({
      id: 'p-2',
      type: 'podcast',
      title: 'Public Podcast Fallback',
      author: 'Host B',
      date: '2026-12-06',
      imageSrc: '',
      imageAlt: '',
      body: [],
    });
    const rFallback = renderReview('podcast', 'p-2');
    expect(
      (await screen.findAllByText('Public Podcast Fallback')).length,
    ).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
    await waitFor(() => {
      expect(changePodcastModerationStatus).toHaveBeenCalledWith({
        postId: 'p-2',
        status: PODCAST_MODERATION_STATUS.rejected,
      });
    });
    rFallback.unmount();

    mockSearchQuery = 'from=approved';
    (fetchPodcastModerationDetail as jest.Mock).mockResolvedValueOnce(null);
    (fetchPodcastDetail as jest.Mock).mockResolvedValueOnce(null);
    const rNotFound = renderReview('podcast', 'p-missing');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Podcast details not found for this submission.',
    );
    rNotFound.unmount();

    (fetchPodcastModerationDetail as jest.Mock).mockResolvedValueOnce(null);
    (fetchPodcastDetail as jest.Mock).mockResolvedValueOnce({
      id: 'p-3',
      type: 'podcast',
      title: 'Approved Podcast Fallback',
      author: '',
      date: '',
      imageSrc: '',
      imageAlt: '',
      body: [],
    });
    const rApprovedFallback = renderReview('podcast', 'p-3');
    expect(await screen.findByText('Approved')).toBeInTheDocument();
    rApprovedFallback.unmount();
  });

  it('covers reel error guards, management preview, article errors, and unknown contentType', async () => {
    (isReelsApiConfigured as jest.Mock).mockReturnValueOnce(false);
    const rUnconf = renderReview('reel', 'r-1');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Reels API is not configured.',
    );
    rUnconf.unmount();

    const rEmptyReel = renderReview('reel', '   ');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Reel details not found for this submission.',
    );
    rEmptyReel.unmount();

    (fetchReel as jest.Mock).mockResolvedValueOnce(null);
    const rNullReel = renderReview('reel', 'r-404');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Reel details not found for this submission.',
    );
    rNullReel.unmount();

    const rEmptyArticle = renderReview('article', '   ');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Article details not found for this submission.',
    );
    rEmptyArticle.unmount();

    (getArticle as jest.Mock).mockResolvedValueOnce({
      id: '',
      title: '',
    });
    const rNullArticleDetail = renderReview('article', '99');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Article details not found for this submission.',
    );
    rNullArticleDetail.unmount();

    mockSearchQuery = 'from=approved';
    (getArticle as jest.Mock).mockResolvedValueOnce({
      id: 'article-27',
      title: 'Rejected Article Fallback',
      article_status: 2,
      authorName: 'Story Author',
      content: '<p>Body</p>',
    });
    const rRejectedArticle = renderReview('article', '27');
    expect(await screen.findByText('Rejected')).toBeInTheDocument();
    rRejectedArticle.unmount();

    (getArticle as jest.Mock).mockRejectedValueOnce('raw non-error rejection');
    const rNonErr = renderReview('article', '99');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Failed to load submission details.',
    );
    rNonErr.unmount();

    mockSearchQuery = 'from=management&type=article';
    (getArticle as jest.Mock).mockResolvedValueOnce({
      id: 'article-27',
      article_id: 27,
      title: 'Management Preview Article',
      article_status: 1,
      authorName: 'Story Author',
      content: '<p>Body</p>',
    });
    const rMgmt = renderReview('article', '27');
    expect(
      await screen.findByRole('link', { name: 'My Stories' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
    rMgmt.unmount();

    const rUnknown = renderReview('unknown-type', '123');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Detail preview is not available for this content type yet.',
    );
    rUnknown.unmount();
  });
});
