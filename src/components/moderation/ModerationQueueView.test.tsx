import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { ModerationQueueView } from '@/components/moderation/ModerationQueueView';
import { AppProvider } from '@/contexts/context';
import { ModerationDecisionsProvider } from '@/contexts/ModerationDecisionsContext';
import {
  getStoredMediaItem,
  saveStoredMediaItem,
} from '@/lib/admin/media-local-store';
import { setAuthToken } from '@/test-utils/cookies';

jest.mock('@/services/user.service', () => ({
  getYouthProfile: jest.fn().mockResolvedValue(null),
}));

jest.mock('@/lib/api/articles', () => ({
  fetchArticleModerationRows: jest.fn().mockResolvedValue({
    rows: [
      {
        id: 'article-101',
        title: 'Learning Today, Leading Tomorrow',
        contentType: 'article',
        typeLabel: 'Article',
        submittedBy: 'Sneha Verma',
        userType: 'Youth',
        state: 'DELHI',
        district: 'New Delhi',
        dateLabel: '15 Jul 2026',
        dateIso: '2026-07-15',
        queue: 'pending',
        reviewHref: '/review-submission/article/101',
        sourceId: '101',
        published: true,
      },
    ],
    total: 1,
  }),
  isArticlesApiConfigured: jest.fn().mockReturnValue(true),
}));

jest.mock('@/lib/api/blog-moderation', () => ({
  BLOG_MODERATION_STATUS: {
    unpublished: 0,
    published: 1,
    rejected: 2,
    pending: 3,
    draft: 4,
  },
  fetchWrittenModerationRows: jest.fn().mockResolvedValue({
    rows: [],
    total: 0,
  }),
  isBlogWpApiConfigured: jest.fn().mockReturnValue(false),
}));

jest.mock('@/lib/api/featured', () => ({
  listAllFeatured: jest.fn().mockResolvedValue([]),
  syncFeaturedPlacementFromSettings: jest.fn(),
}));

jest.mock('@/lib/api/podcast-moderation', () => ({
  PODCAST_MODERATION_STATUS: {
    unpublished: 0,
    published: 1,
    rejected: 2,
    pending: 3,
    draft: 4,
  },
  fetchPodcastModerationRows: jest.fn().mockResolvedValue([]),
  fetchPodcastModerationPage: jest.fn().mockResolvedValue({ rows: [], total: 0 }),
  changePodcastModerationStatus: jest.fn(),
}));

jest.mock('@/lib/api/reel-moderation', () => ({
  fetchReelModerationPage: jest.fn().mockResolvedValue({ rows: [], total: 0 }),
  changeReelModerationStatus: jest.fn().mockResolvedValue('ok'),
}));

jest.mock('@/lib/api/reels', () => ({
  isReelsApiConfigured: jest.fn().mockReturnValue(true),
}));

jest.mock('@/lib/api/moderation', () => ({
  MODERATION_PATHS: {
    pending: '/pending-submissions',
    approved: '/approved-submissions',
    featured: '/featured-content',
    management: '/my-stories',
    reviewPattern: '/review-submission/{contentType}/{id}',
  },
  MODERATION_FEATURED_LIMIT: 8,
  MODERATION_REVALIDATE_SECONDS: 300,
  buildModerationReviewHref: (contentType: string, id: string) =>
    `/review-submission/${encodeURIComponent(contentType)}/${encodeURIComponent(id)}`,
}));

jest.mock('@/lib/moderation/apply-written-action', () => ({
  applyWrittenModerationAction: jest.fn().mockResolvedValue({ ok: true }),
}));

jest.mock('@/lib/moderation/moderation-kpi', () => ({
  fetchCombinedModerationKpi: jest.fn().mockResolvedValue({
    pending: 3,
    approved: 5,
    rejected: 1,
    this_week: { pending: 1, approved: 2, rejected: 0 },
  }),
  formatModerationWeekDelta: jest.fn().mockReturnValue('+1'),
}));

describe('ModerationQueueView', () => {
  beforeEach(() => {
    setAuthToken('tok');
    window.localStorage.clear();
    const { fetchPodcastModerationPage } = jest.requireMock(
      '@/lib/api/podcast-moderation',
    ) as { fetchPodcastModerationPage: jest.Mock };
    fetchPodcastModerationPage.mockReset();
    fetchPodcastModerationPage.mockResolvedValue({ rows: [], total: 0 });
    const { fetchReelModerationPage, changeReelModerationStatus } =
      jest.requireMock('@/lib/api/reel-moderation') as {
        fetchReelModerationPage: jest.Mock;
        changeReelModerationStatus: jest.Mock;
      };
    fetchReelModerationPage.mockReset();
    fetchReelModerationPage.mockResolvedValue({ rows: [], total: 0 });
    changeReelModerationStatus.mockReset();
    changeReelModerationStatus.mockResolvedValue('ok');
    const { applyWrittenModerationAction } = jest.requireMock(
      '@/lib/moderation/apply-written-action',
    ) as { applyWrittenModerationAction: jest.Mock };
    applyWrittenModerationAction.mockReset();
    applyWrittenModerationAction.mockResolvedValue({ usedApi: true });
  });

  it('renders pending heading, tabs, and loaded row', async () => {
    render(
      <AppProvider>
        <ModerationDecisionsProvider>
          <ModerationQueueView
            mode="pending"
            title="Pending submissions"
            subtitle="Review queue"
            stats={[]}
          />
        </ModerationDecisionsProvider>
      </AppProvider>,
    );

    expect(
      screen.getByRole('heading', { name: /Pending submissions/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Article' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Blog' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Reels' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Media' })).toBeInTheDocument();

    await waitFor(() => {
      expect(
        screen.getByText('Learning Today, Leading Tomorrow'),
      ).toBeInTheDocument();
    });
  });

  it('loads browser-local Media submissions and approves them locally', async () => {
    const media = saveStoredMediaItem({
      mediaType: 'image_gallery',
      title: 'Local community gallery',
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
          <ModerationQueueView
            mode="pending"
            title="Pending submissions"
            subtitle="Review queue"
            stats={[]}
          />
        </ModerationDecisionsProvider>
      </AppProvider>,
    );

    await screen.findByText('Learning Today, Leading Tomorrow');
    fireEvent.click(screen.getByRole('tab', { name: 'Media' }));

    await waitFor(() => {
      expect(screen.getByText('Local community gallery')).toBeInTheDocument();
    });
    expect(
      screen.getByRole('link', { name: /Review Local community gallery/i }),
    ).toHaveAttribute(
      'href',
      `/review-submission/media/${encodeURIComponent(media.id)}?from=pending`,
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Approve Local community gallery',
      }),
    );

    await waitFor(() => {
      expect(getStoredMediaItem(media.id)?.status).toBe('Published');
    });
  });

  it('loads reel rows when the Reel tab is selected and can approve via update-reel', async () => {
    const { fetchReelModerationPage, changeReelModerationStatus } =
      jest.requireMock('@/lib/api/reel-moderation') as {
        fetchReelModerationPage: jest.Mock;
        changeReelModerationStatus: jest.Mock;
      };
    fetchReelModerationPage.mockResolvedValue({
      rows: [
        {
          id: 'reel-9',
          title: 'Pending youth reel',
          contentType: 'reel',
          typeLabel: 'Reel',
          submittedBy: 'Asha',
          userType: 'Youth',
          state: 'India',
          district: '—',
          dateLabel: '10 Mar 2026',
          queue: 'pending',
          statusDisplay: 'Pending',
          reviewHref: '/review-submission/reel/9',
          sourceId: '9',
          published: false,
        },
      ],
      total: 1,
    });
    changeReelModerationStatus.mockResolvedValue('Reel updated successfully');

    render(
      <AppProvider>
        <ModerationDecisionsProvider>
          <ModerationQueueView
            mode="pending"
            title="Pending submissions"
            subtitle="Review queue"
            stats={[]}
          />
        </ModerationDecisionsProvider>
      </AppProvider>,
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Reels' }));

    await waitFor(() => {
      expect(screen.getByText('Pending youth reel')).toBeInTheDocument();
    });
    expect(fetchReelModerationPage).toHaveBeenCalledWith('pending', {
      page: 1,
      pageSize: 10,
    });

    fireEvent.click(
      screen.getByRole('button', { name: 'Approve Pending youth reel' }),
    );

    await waitFor(() => {
      expect(changeReelModerationStatus).toHaveBeenCalledWith({
        id: '9',
        status: 'PUBLISHED',
      });
    });
  });

  it('applies additive UX4G classes on filter, table, and row actions', async () => {
    render(
      <AppProvider>
        <ModerationDecisionsProvider>
          <ModerationQueueView
            mode="pending"
            title="Pending submissions"
            subtitle="Review queue"
            stats={[]}
          />
        </ModerationDecisionsProvider>
      </AppProvider>,
    );

    const filterBtn = screen.getByRole('button', { name: /Filters/i });
    expect(filterBtn.className).toMatch(/ux4g-btn/);
    expect(filterBtn.className).toMatch(/ux4g-btn-secondary/);
    expect(filterBtn.className).toMatch(/ux4g-btn-md/);

    const heading = screen.getByRole('heading', {
      name: /Pending submissions/i,
    });
    expect(heading.className).toMatch(/ux4g-text/);
    expect(heading.className).toMatch(/ux4g-fs-28/);

    await waitFor(() => {
      expect(
        screen.getByText('Learning Today, Leading Tomorrow'),
      ).toBeInTheDocument();
    });

    const table = screen.getByRole('table', { name: /Pending submissions/i });
    expect(table.className).toMatch(/ux4g-table/);
    expect(table.parentElement?.className).toMatch(/ux4g-table-responsive/);

    const pageSizeSelect = screen.getByLabelText(/Rows per page/i);
    expect(pageSizeSelect.closest('.ux4g-page-size-select-wrapper')).not.toBeNull();

    const reviewLink = screen.getByRole('link', {
      name: /Review Learning Today, Leading Tomorrow/i,
    });
    expect(reviewLink.className).toMatch(/ux4g-icon-btn/);
    expect(reviewLink.className).toMatch(/ux4g-icon-btn-sm/);

    const approveBtn = screen.getAllByRole('button', {
      name: /Approve Learning Today, Leading Tomorrow/i,
    })[0];
    expect(approveBtn.className).toMatch(/ux4g-icon-btn/);
  });

  it('applies additive UX4G classes on approved-mode star action', async () => {
    render(
      <AppProvider>
        <ModerationDecisionsProvider>
          <ModerationQueueView
            mode="approved"
            title="Approved submissions"
            subtitle="Approved queue"
            stats={[]}
          />
        </ModerationDecisionsProvider>
      </AppProvider>,
    );

    await waitFor(() => {
      expect(
        screen.getByText('Learning Today, Leading Tomorrow'),
      ).toBeInTheDocument();
    });

    expect(
      screen.getByRole('columnheader', { name: /District/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('columnheader', { name: /Approved on/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('columnheader', { name: /Views/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('columnheader', { name: /Likes/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('columnheader', { name: /Published/i }),
    ).toBeInTheDocument();
    expect(screen.getByText('New Delhi')).toBeInTheDocument();
    expect(screen.getByText('15 Jul 2026')).toBeInTheDocument();

    const starBtn = screen.getByRole('button', {
      name: /Featured settings for Learning Today, Leading Tomorrow/i,
    });
    expect(starBtn.className).toMatch(/ux4g-icon-btn/);
    expect(starBtn.className).toMatch(/ux4g-icon-btn-sm/);
  });

  it('hides the featured star on the approved podcasts tab', async () => {
    const { fetchPodcastModerationPage } = jest.requireMock(
      '@/lib/api/podcast-moderation',
    ) as {
      fetchPodcastModerationPage: jest.Mock;
    };
    fetchPodcastModerationPage.mockResolvedValueOnce({
      total: 1,
      rows: [
      {
        id: 'podcast-1',
        title: 'Youth Voices Episode',
        contentType: 'podcast',
        typeLabel: 'Podcast',
        submittedBy: 'Asha Rao',
        userType: 'Youth',
        state: 'KARNATAKA',
        district: 'Bengaluru',
        dateLabel: '20 Jul 2026',
        dateIso: '2026-07-20',
        queue: 'approved',
        published: true,
        reviewHref: '/review-submission/podcast/1',
        sourceId: '1',
      },
      ],
    });

    render(
      <AppProvider>
        <ModerationDecisionsProvider>
          <ModerationQueueView
            mode="approved"
            title="Approved submissions"
            subtitle="Approved queue"
            stats={[]}
          />
        </ModerationDecisionsProvider>
      </AppProvider>,
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Podcasts' }));

    await waitFor(() => {
      expect(screen.getByText('Youth Voices Episode')).toBeInTheDocument();
    });

    expect(
      screen.getByRole('link', { name: /Review Youth Voices Episode/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Featured settings/i }),
    ).not.toBeInTheDocument();
  });

  it('unpublishes an approved podcast via change-podcast-status', async () => {
    const { fetchPodcastModerationPage, changePodcastModerationStatus } =
      jest.requireMock('@/lib/api/podcast-moderation') as {
        fetchPodcastModerationPage: jest.Mock;
        changePodcastModerationStatus: jest.Mock;
      };
    changePodcastModerationStatus.mockReset();
    changePodcastModerationStatus.mockResolvedValue(undefined);
    fetchPodcastModerationPage.mockResolvedValue({
      total: 1,
      rows: [
      {
        id: 'podcast-enc-1',
        title: 'Youth Voices Episode',
        contentType: 'podcast',
        typeLabel: 'Podcast',
        submittedBy: 'Asha Rao',
        userType: 'Youth',
        state: 'KARNATAKA',
        district: 'Bengaluru',
        dateLabel: '20 Jul 2026',
        dateIso: '2026-07-20',
        queue: 'approved',
        published: true,
        reviewHref: '/review-submission/podcast/enc-1',
        sourceId: '99',
      },
      ],
    });

    render(
      <AppProvider>
        <ModerationDecisionsProvider>
          <ModerationQueueView
            mode="approved"
            title="Approved submissions"
            subtitle="Approved queue"
            stats={[]}
          />
        </ModerationDecisionsProvider>
      </AppProvider>,
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Podcasts' }));

    await waitFor(() => {
      expect(screen.getByText('Youth Voices Episode')).toBeInTheDocument();
    });

    const toggle = screen.getByRole('button', {
      name: /Toggle published for Youth Voices Episode/i,
    });
    fireEvent.click(toggle);

    await waitFor(() => {
      expect(changePodcastModerationStatus).toHaveBeenCalledWith({
        postId: 'enc-1',
        status: 0,
      });
    });
  });

  it('does not render Views and Likes columns in pending mode', async () => {
    render(
      <AppProvider>
        <ModerationDecisionsProvider>
          <ModerationQueueView
            mode="pending"
            title="Pending submissions"
            subtitle="Review queue"
            stats={[]}
          />
        </ModerationDecisionsProvider>
      </AppProvider>,
    );

    await waitFor(() => {
      expect(
        screen.getByText('Learning Today, Leading Tomorrow'),
      ).toBeInTheDocument();
    });

    expect(
      screen.queryByRole('columnheader', { name: /Views/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('columnheader', { name: /Likes/i }),
    ).not.toBeInTheDocument();
  });

  it('displays a success toast when a submission is approved', async () => {
    render(
      <AppProvider>
        <ModerationDecisionsProvider>
          <ModerationQueueView
            mode="pending"
            title="Pending submissions"
            subtitle="Review queue"
            stats={[]}
          />
        </ModerationDecisionsProvider>
      </AppProvider>,
    );

    await waitFor(() => {
      expect(
        screen.getByText('Learning Today, Leading Tomorrow'),
      ).toBeInTheDocument();
    });

    const approveBtn = screen.getByRole('button', {
      name: /^Approve Learning Today, Leading Tomorrow$/i,
    });
    approveBtn.click();

    await waitFor(() => {
      expect(
        screen.getByText(/approved and moved to Approved submissions/i),
      ).toBeInTheDocument();
    });
  });

  it('unpublishes an approved article through the publish toggle', async () => {
    const { applyWrittenModerationAction } = jest.requireMock(
      '@/lib/moderation/apply-written-action',
    ) as { applyWrittenModerationAction: jest.Mock };
    applyWrittenModerationAction.mockResolvedValue({ usedApi: true });

    render(
      <AppProvider>
        <ModerationDecisionsProvider>
          <ModerationQueueView
            mode="approved"
            title="Approved submissions"
            subtitle="Approved queue"
            stats={[]}
          />
        </ModerationDecisionsProvider>
      </AppProvider>,
    );

    const toggle = await screen.findByRole('button', {
      name: /Toggle published for Learning Today, Leading Tomorrow/i,
    });
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(toggle);

    await waitFor(() => {
      expect(applyWrittenModerationAction).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'unpublish',
          row: expect.objectContaining({ id: 'article-101' }),
        }),
      );
    });
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
  });

  it('reverts the publish toggle when the API fails', async () => {
    const { applyWrittenModerationAction } = jest.requireMock(
      '@/lib/moderation/apply-written-action',
    ) as { applyWrittenModerationAction: jest.Mock };
    applyWrittenModerationAction.mockRejectedValueOnce(new Error('down'));

    render(
      <AppProvider>
        <ModerationDecisionsProvider>
          <ModerationQueueView
            mode="approved"
            title="Approved submissions"
            subtitle="Approved queue"
            stats={[]}
          />
        </ModerationDecisionsProvider>
      </AppProvider>,
    );

    const toggle = await screen.findByRole('button', {
      name: /Toggle published for Learning Today, Leading Tomorrow/i,
    });
    fireEvent.click(toggle);

    await waitFor(() => {
      expect(
        screen.getAllByText(/Failed to unpublish. Please try again./i).length,
      ).toBeGreaterThan(0);
    });
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
  });
});
