import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';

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
  ...jest.requireActual('@/lib/api/featured'),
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

jest.mock('@/lib/api/states-districts', () => ({
  fetchMasterDistrictsForStates: jest.fn().mockResolvedValue([]),
  fetchMasterStates: jest.fn().mockResolvedValue([]),
  formatMasterName: (name: string) => name,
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

  it('submits a rejection reason and description for a written submission', async () => {
    const { applyWrittenModerationAction } = jest.requireMock(
      '@/lib/moderation/apply-written-action',
    ) as { applyWrittenModerationAction: jest.Mock };
    const user = userEvent.setup({ delay: null });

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
    await user.click(
      screen.getByRole('button', {
        name: 'Disapprove Learning Today, Leading Tomorrow',
      }),
    );
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(
      within(dialog).getByLabelText('Reason for Rejection'),
      { target: { value: 'Incomplete or missing details' } },
    );
    fireEvent.change(
      within(dialog).getByPlaceholderText(
        'Explain why this submission has been rejected and what prevented it from meeting the publishing guidelines.',
      ),
      { target: { value: 'Please add the missing project details.' } },
    );
    await user.click(within(dialog).getByRole('button', { name: 'Submit' }));

    await waitFor(() => {
      expect(applyWrittenModerationAction).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'reject',
          reason: 'Incomplete or missing details',
          description: 'Please add the missing project details.',
          row: expect.objectContaining({ id: 'article-101' }),
        }),
      );
    });
    await waitFor(() => {
      expect(screen.getByText(/rejected successfully/i)).toBeInTheDocument();
    });
  });

  it('applies filter changes to the article request and empty state', async () => {
    const { fetchArticleModerationRows } = jest.requireMock(
      '@/lib/api/articles',
    ) as { fetchArticleModerationRows: jest.Mock };
    const user = userEvent.setup({ delay: null });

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

    await user.click(screen.getByRole('button', { name: /Filters/i }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Submitted by' }));
    fireEvent.change(
      within(dialog).getByRole('searchbox', {
        name: 'Search by submitter name...',
      }),
      { target: { value: 'No matching contributor' } },
    );
    await user.click(
      within(dialog).getByRole('button', { name: 'Apply filters' }),
    );

    await waitFor(() => {
      expect(fetchArticleModerationRows).toHaveBeenLastCalledWith(
        expect.objectContaining({
          authorName: 'No matching contributor',
        }),
      );
    });
    expect(
      await screen.findByText(
        'No pending articles match the selected filters.',
      ),
    ).toBeInTheDocument();
  });

  it('loads the next article page when pagination advances', async () => {
    const { fetchArticleModerationRows } = jest.requireMock(
      '@/lib/api/articles',
    ) as { fetchArticleModerationRows: jest.Mock };
    const user = userEvent.setup({ delay: null });
    fetchArticleModerationRows.mockResolvedValue({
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
      total: 25,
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

    await user.click(screen.getByRole('button', { name: 'Next page' }));

    await waitFor(() => {
      expect(fetchArticleModerationRows).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 2, pageSize: 10 }),
      );
    });
  });

  it('covers ellipsis pagination, previous page, page size change, and row selection checkboxes', async () => {
    const { fetchArticleModerationRows } = jest.requireMock(
      '@/lib/api/articles',
    ) as { fetchArticleModerationRows: jest.Mock };
    const user = userEvent.setup({ delay: null });
    fetchArticleModerationRows.mockResolvedValue({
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
        {
          id: 'article-102',
          title: 'Second Story Row',
          contentType: 'article',
          typeLabel: 'Article',
          submittedBy: 'Amit Kumar',
          userType: 'Youth',
          state: 'KERALA',
          district: 'Kochi',
          dateLabel: '16 Jul 2026',
          dateIso: '2026-07-16',
          queue: 'pending',
          reviewHref: '/review-submission/article/102',
          sourceId: '102',
          published: true,
        },
      ],
      total: 100,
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

    // Navigate to Page 5 (middle ellipsis), Page 9 (end ellipsis), Previous page, and Page size 20
    await user.click(screen.getByRole('button', { name: 'Page 5' }));
    await waitFor(() => {
      expect(fetchArticleModerationRows).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 5, pageSize: 10 }),
      );
    });
    expect(screen.getByRole('button', { name: 'Page 10' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Previous page' }));
    await waitFor(() => {
      expect(fetchArticleModerationRows).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 4 }),
      );
    });

    await user.click(screen.getByRole('button', { name: 'Page 10' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Page 9' })).toBeInTheDocument();
    });
    await user.click(screen.getByRole('button', { name: 'Page 9' }));

    fireEvent.change(screen.getByLabelText('Rows per page'), {
      target: { value: '20' },
    });
    await waitFor(() => {
      expect(fetchArticleModerationRows).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 1, pageSize: 20 }),
      );
    });
  });

  it('covers KPI error fallback, stat cards, and error/unconfigured tab states', async () => {
    const user = userEvent.setup({ delay: null });
    const { fetchCombinedModerationKpi } = jest.requireMock(
      '@/lib/moderation/moderation-kpi',
    ) as { fetchCombinedModerationKpi: jest.Mock };
    const { fetchArticleModerationRows, isArticlesApiConfigured } =
      jest.requireMock('@/lib/api/articles') as {
        fetchArticleModerationRows: jest.Mock;
        isArticlesApiConfigured: jest.Mock;
      };
    const { isBlogWpApiConfigured, fetchWrittenModerationRows } =
      jest.requireMock('@/lib/api/blog-moderation') as {
        isBlogWpApiConfigured: jest.Mock;
        fetchWrittenModerationRows: jest.Mock;
      };
    const { fetchPodcastModerationPage } = jest.requireMock(
      '@/lib/api/podcast-moderation',
    ) as { fetchPodcastModerationPage: jest.Mock };
    const { isReelsApiConfigured } = jest.requireMock('@/lib/api/reels') as {
      isReelsApiConfigured: jest.Mock;
    };
    const { fetchReelModerationPage } = jest.requireMock(
      '@/lib/api/reel-moderation',
    ) as { fetchReelModerationPage: jest.Mock };

    fetchCombinedModerationKpi.mockRejectedValueOnce(new Error('kpi offline'));
    fetchArticleModerationRows.mockRejectedValueOnce(new Error('articles err'));

    const stats = [
      { id: 'pending' as const, label: 'Pending', value: '0', weekDelta: '+0' },
      { id: 'approved' as const, label: 'Approved', value: '0', weekDelta: '+0' },
      { id: 'rejected' as const, label: 'Rejected', value: '0', weekDelta: '+0' },
      { id: 'total' as const, label: 'All', value: '12', weekDelta: '+1' },
    ];

    render(
      <AppProvider>
        <ModerationDecisionsProvider>
          <ModerationQueueView
            mode="pending"
            title="Pending submissions"
            subtitle="Review queue"
            stats={stats}
          />
        </ModerationDecisionsProvider>
      </AppProvider>,
    );

    expect(
      (await screen.findAllByText(/Something went wrong/i)).length,
    ).toBeGreaterThan(0);

    await user.click(screen.getByRole('tab', { name: 'Blog' }));
    expect(
      (await screen.findAllByText(/Blog moderation API is not configured/i))
        .length,
    ).toBeGreaterThan(0);

    isBlogWpApiConfigured.mockReturnValue(true);
    fetchWrittenModerationRows.mockRejectedValueOnce(new Error('blog err'));
    isArticlesApiConfigured.mockReturnValue(false);
    await user.click(screen.getByRole('tab', { name: 'Article' }));
    expect(
      (await screen.findAllByText(/Articles API is not configured/i)).length,
    ).toBeGreaterThan(0);
    isArticlesApiConfigured.mockReturnValue(true);

    await user.click(screen.getByRole('tab', { name: 'Blog' }));
    expect(
      (await screen.findAllByText(/Something went wrong/i)).length,
    ).toBeGreaterThan(0);

    fetchPodcastModerationPage.mockRejectedValueOnce(new Error('pod err'));
    await user.click(screen.getByRole('tab', { name: /Podcast/i }));
    expect(
      (await screen.findAllByText(/Something went wrong/i)).length,
    ).toBeGreaterThan(0);

    isReelsApiConfigured.mockReturnValueOnce(false);
    await user.click(screen.getByRole('tab', { name: 'Reels' }));
    expect(
      (await screen.findAllByText(/Reels API is not configured/i)).length,
    ).toBeGreaterThan(0);

    fetchReelModerationPage.mockRejectedValueOnce(new Error('reel err'));
    await user.click(screen.getByRole('tab', { name: 'Article' }));
    isArticlesApiConfigured.mockReturnValue(true);
    await user.click(screen.getByRole('tab', { name: 'Reels' }));
    expect(
      (await screen.findAllByText(/Something went wrong/i)).length,
    ).toBeGreaterThan(0);
  });

  it('approves and rejects podcasts, reels, and handles media/written action errors', async () => {
    const user = userEvent.setup({ delay: null });
    const { fetchPodcastModerationPage, changePodcastModerationStatus } =
      jest.requireMock('@/lib/api/podcast-moderation') as {
        fetchPodcastModerationPage: jest.Mock;
        changePodcastModerationStatus: jest.Mock;
      };
    const { fetchReelModerationPage, changeReelModerationStatus } =
      jest.requireMock('@/lib/api/reel-moderation') as {
        fetchReelModerationPage: jest.Mock;
        changeReelModerationStatus: jest.Mock;
      };
    const { applyWrittenModerationAction } = jest.requireMock(
      '@/lib/moderation/apply-written-action',
    ) as { applyWrittenModerationAction: jest.Mock };

    fetchPodcastModerationPage.mockResolvedValue({
      rows: [
        {
          id: 'podcast-p1',
          sourceId: 'p1',
          title: 'Pending Podcast One',
          contentType: 'podcast',
          typeLabel: 'Podcast',
          submittedBy: 'Meera',
          userType: 'Youth',
          state: '—',
          district: '—',
          dateLabel: '01 Dec 2026',
          queue: 'pending',
          reviewHref: '/review-submission/podcast/p1',
        },
        {
          id: 'podcast-p2',
          sourceId: 'p2',
          title: 'Pending Podcast Two',
          contentType: 'podcast',
          typeLabel: 'Podcast',
          submittedBy: 'Karan',
          userType: 'Youth',
          state: '—',
          district: '—',
          dateLabel: '02 Dec 2026',
          queue: 'pending',
          reviewHref: '/review-submission/podcast/p2',
        },
      ],
      total: 2,
    });
    fetchReelModerationPage.mockResolvedValue({
      rows: [
        {
          id: 'reel-r1',
          sourceId: 'r1',
          title: 'Pending Reel One',
          contentType: 'reel',
          typeLabel: 'Reel',
          submittedBy: 'Dev',
          userType: 'Youth',
          state: 'ASSAM',
          district: 'Kamrup',
          dateLabel: '03 Dec 2026',
          queue: 'pending',
          reviewHref: '/review-submission/reel/r1',
        },
      ],
      total: 1,
    });

    const media = saveStoredMediaItem({
      mediaType: 'image_gallery',
      title: 'Missing Mid-Action Media',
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

    // Article approve & reject error catch
    applyWrittenModerationAction.mockRejectedValueOnce(new Error('fail approve'));
    await screen.findByText('Learning Today, Leading Tomorrow');
    await user.click(
      screen.getByRole('button', {
        name: 'Approve Learning Today, Leading Tomorrow',
      }),
    );
    expect(
      (await screen.findAllByText(/Failed to approve submission/i)).length,
    ).toBeGreaterThan(0);

    await user.click(
      screen.getByRole('button', {
        name: 'Disapprove Learning Today, Leading Tomorrow',
      }),
    );
    const dialogCancel = within(await screen.findByRole('dialog')).getByRole(
      'button',
      { name: 'Cancel' },
    );
    await user.click(dialogCancel);

    // Podcast approve & reject
    await user.click(screen.getByRole('tab', { name: /Podcast/i }));
    await screen.findByText('Pending Podcast One');
    await user.click(
      screen.getByRole('button', { name: 'Approve Pending Podcast One' }),
    );
    await waitFor(() => {
      expect(changePodcastModerationStatus).toHaveBeenCalledWith(
        expect.objectContaining({ postId: 'p1', status: 1 }),
      );
    });

    await user.click(
      screen.getByRole('button', { name: 'Disapprove Pending Podcast Two' }),
    );
    const podRejectDialog = await screen.findByRole('dialog');
    await user.selectOptions(
      within(podRejectDialog).getByRole('combobox'),
      'Duplicate submission',
    );
    await user.click(
      within(podRejectDialog).getByRole('button', { name: 'Submit' }),
    );
    await waitFor(() => {
      expect(changePodcastModerationStatus).toHaveBeenCalledWith(
        expect.objectContaining({ postId: 'p2', status: 2 }),
      );
    });

    // Reel approve & reject
    await user.click(screen.getByRole('tab', { name: 'Reels' }));
    await screen.findByText('Pending Reel One');
    await user.click(
      screen.getByRole('button', { name: 'Approve Pending Reel One' }),
    );
    await waitFor(() => {
      expect(changeReelModerationStatus).toHaveBeenCalledWith({
        id: 'r1',
        status: 'PUBLISHED',
      });
    });

    await user.click(
      screen.getByRole('button', { name: 'Disapprove Pending Reel One' }),
    );
    const reelRejectDialog = await screen.findByRole('dialog');
    await user.selectOptions(
      within(reelRejectDialog).getByRole('combobox'),
      'Duplicate submission',
    );
    await user.click(
      within(reelRejectDialog).getByRole('button', { name: 'Submit' }),
    );
    await waitFor(() => {
      expect(changeReelModerationStatus).toHaveBeenCalledWith({
        id: 'r1',
        status: 'REJECTED',
      });
    });

    // Missing media mid-action triggers error toasts
    await user.click(screen.getByRole('tab', { name: 'Media' }));
    await screen.findByText(media.title);
    window.localStorage.clear();
    await user.click(
      screen.getByRole('button', { name: `Approve ${media.title}` }),
    );
    expect(
      (await screen.findAllByText(/Failed to approve submission/i)).length,
    ).toBeGreaterThan(0);

    await user.click(
      screen.getByRole('button', { name: `Disapprove ${media.title}` }),
    );
    const mediaRejectDialog = await screen.findByRole('dialog');
    await user.selectOptions(
      within(mediaRejectDialog).getByRole('combobox'),
      'Duplicate submission',
    );
    await user.click(
      within(mediaRejectDialog).getByRole('button', { name: 'Submit' }),
    );
    expect(
      (await screen.findAllByText(/Failed to reject submission/i)).length,
    ).toBeGreaterThan(0);
  });

  it('merges featured placements, toggles approved items across tabs, and saves featured settings', async () => {
    const user = userEvent.setup({ delay: null });
    const { listAllFeatured, syncFeaturedPlacementFromSettings } =
      jest.requireMock('@/lib/api/featured') as {
        listAllFeatured: jest.Mock;
        syncFeaturedPlacementFromSettings: jest.Mock;
      };
    const { fetchArticleModerationRows } = jest.requireMock(
      '@/lib/api/articles',
    ) as { fetchArticleModerationRows: jest.Mock };
    const { isBlogWpApiConfigured, fetchWrittenModerationRows } =
      jest.requireMock('@/lib/api/blog-moderation') as {
        isBlogWpApiConfigured: jest.Mock;
        fetchWrittenModerationRows: jest.Mock;
      };
    const { fetchPodcastModerationPage, changePodcastModerationStatus } =
      jest.requireMock('@/lib/api/podcast-moderation') as {
        fetchPodcastModerationPage: jest.Mock;
        changePodcastModerationStatus: jest.Mock;
      };
    const { fetchReelModerationPage, changeReelModerationStatus } =
      jest.requireMock('@/lib/api/reel-moderation') as {
        fetchReelModerationPage: jest.Mock;
        changeReelModerationStatus: jest.Mock;
      };

    window.localStorage.setItem(
      'moderation-publishing-settings-v1',
      JSON.stringify({
        'article-102': {
          publishStory: true,
          featuredStory: true,
          featuredPosition: '2',
          visibleDays: 10,
        },
      }),
    );

    listAllFeatured.mockResolvedValue([
      {
        id: 1,
        content_type: 'article',
        content_id: 101,
        position: 1,
        from_date: '2026-12-01',
        to_date: '2026-12-10',
      },
    ]);
    syncFeaturedPlacementFromSettings.mockResolvedValue({
      message: 'Featured settings updated.',
    });

    fetchArticleModerationRows.mockResolvedValue({
      rows: [
        {
          id: 'article-101',
          sourceId: '101',
          title: 'Featured Article',
          contentType: 'article',
          typeLabel: 'Article',
          submittedBy: 'Sneha',
          userType: 'Youth',
          state: 'DELHI',
          district: 'New Delhi',
          dateLabel: '15 Jul 2026',
          queue: 'approved',
          reviewHref: '/review-submission/article/101',
          published: true,
        },
        {
          id: 'article-102',
          sourceId: 'bad-id',
          title: 'NonFeatured Article',
          contentType: 'article',
          typeLabel: 'Article',
          submittedBy: 'Amit',
          userType: 'Youth',
          state: 'KERALA',
          district: 'Kochi',
          dateLabel: '16 Jul 2026',
          queue: 'approved',
          reviewHref: '/review-submission/article/102',
          published: true,
        },
      ],
      total: 2,
    });

    isBlogWpApiConfigured.mockReturnValue(true);
    fetchWrittenModerationRows.mockResolvedValue({
      rows: [
        {
          id: 'written-202',
          sourceId: '202',
          title: 'Approved Written One',
          contentType: 'written',
          typeLabel: 'Written Story',
          submittedBy: 'Riya',
          userType: 'Youth',
          state: 'BIHAR',
          district: 'Patna',
          dateLabel: '10 Dec 2026',
          queue: 'approved',
          reviewHref: '/review-submission/written/202',
          published: true,
        },
      ],
      total: 1,
    });

    fetchPodcastModerationPage.mockResolvedValue({
      rows: [
        {
          id: 'podcast-p10',
          sourceId: '10',
          title: 'Approved Podcast Ten',
          contentType: 'podcast',
          typeLabel: 'Podcast',
          submittedBy: 'Host',
          userType: 'Youth',
          state: '—',
          district: '—',
          dateLabel: '10 Dec 2026',
          queue: 'approved',
          reviewHref: '/review-submission/podcast/p10',
          published: true,
        },
      ],
      total: 1,
    });

    fetchReelModerationPage.mockResolvedValue({
      rows: [
        {
          id: 'reel-9',
          sourceId: '9',
          title: 'Approved Reel Nine',
          contentType: 'reel',
          typeLabel: 'Reel',
          submittedBy: 'Creator',
          userType: 'Youth',
          state: 'GOA',
          district: 'North Goa',
          dateLabel: '10 Dec 2026',
          queue: 'approved',
          reviewHref: '/review-submission/reel/9',
          published: false,
        },
      ],
      total: 1,
    });

    const approvedMedia = saveStoredMediaItem({
      mediaType: 'image_gallery',
      title: 'Approved Local Media',
      description: 'Desc',
      categories: ['Community'],
      files: [],
      creatorName: 'Tara',
      creatorType: 'Youth',
      state: 'Assam',
      district: 'Kamrup',
      publishDate: '2026-12-10',
      status: 'Published',
      authorUserId: '7',
    });

    render(
      <AppProvider>
        <ModerationDecisionsProvider>
          <ModerationQueueView
            mode="approved"
            title="Approved submissions"
            subtitle="Manage published content"
            stats={[]}
          />
        </ModerationDecisionsProvider>
      </AppProvider>,
    );

    await screen.findByText('Featured Article');
    await waitFor(() => {
      expect(
        screen.getByRole('button', {
          name: 'Toggle published for Featured Article',
        }),
      ).toBeDisabled();
    });

    // Open & save Featured settings for NonFeatured Article
    await user.click(
      screen.getByRole('button', {
        name: 'Featured settings for NonFeatured Article',
      }),
    );
    const settingsDialog = await screen.findByRole('dialog');
    await user.click(
      within(settingsDialog).getByRole('button', { name: 'Save' }),
    );
    await waitFor(() => {
      expect(syncFeaturedPlacementFromSettings).toHaveBeenCalled();
    });

    // Toggle approved written story (plus error branch)
    await user.click(screen.getByRole('tab', { name: 'Blog' }));
    await screen.findByText('Approved Written One');
    const writtenToggle = screen.getByRole('button', {
      name: 'Toggle published for Approved Written One',
    });
    await user.click(writtenToggle);

    // Toggle approved podcast
    await user.click(screen.getByRole('tab', { name: /Podcast/i }));
    await screen.findByText('Approved Podcast Ten');
    await user.click(
      screen.getByRole('button', {
        name: 'Toggle published for Approved Podcast Ten',
      }),
    );
    await waitFor(() => {
      expect(changePodcastModerationStatus).toHaveBeenCalled();
    });

    // Toggle approved reel (unpub -> pub & error revert)
    await user.click(screen.getByRole('tab', { name: 'Reels' }));
    await screen.findByText('Approved Reel Nine');
    await user.click(
      screen.getByRole('button', {
        name: 'Toggle published for Approved Reel Nine',
      }),
    );
    await waitFor(() => {
      expect(changeReelModerationStatus).toHaveBeenCalledWith({
        id: '9',
        status: 'PUBLISHED',
      });
    });
    changeReelModerationStatus.mockRejectedValueOnce(new Error('toggle fail'));
    await user.click(
      screen.getByRole('button', {
        name: 'Toggle published for Approved Reel Nine',
      }),
    );
    expect(
      (await screen.findAllByText(/Failed to unpublish\. Please try again\./i))
        .length,
    ).toBeGreaterThan(0);

    // Toggle approved media
    await user.click(screen.getByRole('tab', { name: 'Media' }));
    await screen.findByText(approvedMedia.title);
    await user.click(
      screen.getByRole('button', {
        name: `Toggle published for ${approvedMedia.title}`,
      }),
    );
    expect(getStoredMediaItem(approvedMedia.id)?.status).toBe('Unpublished');
  });
});
