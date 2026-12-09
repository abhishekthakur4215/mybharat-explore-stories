import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useSearchParams } from 'next/navigation';

import { SuccessStoriesManagement } from '@/components/admin/management/SuccessStoriesManagement';
import { MY_STORIES_TYPE_STORAGE_KEY } from '@/constants/constants';
import {
  buildMyStoriesListCacheKey,
  isMyStoriesListCacheStale,
  resetMyStoriesListCacheForTests,
  writeMyStoriesListCache,
} from '@/lib/admin/my-stories-list-cache';
import {
  createArticle,
  fetchMyArticles,
  getArticle,
} from '@/lib/api/articles';
import {
  fetchMyBlogs,
  fetchWrittenStoryDetails,
  postBlog,
} from '@/lib/api/blog-moderation';
import { fetchPodcastManagementList } from '@/lib/api/podcast-moderation';
import {
  fetchPodcastAdminItem,
  savePodcastFromForm,
} from '@/lib/api/podcast-write';
import { encodeBlogIdParam } from '@/lib/id-crypto';
import { saveStoredMediaItem } from '@/lib/admin/media-local-store';
import { getBlogEngagementBatchBrowser } from '@/lib/api/blog-engagement-client';
import { mapBlogsToAdminStoryRows } from '@/lib/mappers/blog-to-admin-row';
import { mapArticleToAdminStoryRow } from '@/lib/mappers/article-to-admin-row';

const mockReplace = jest.fn();
const mockReplaceBrowserSearchParams = jest.fn();

jest.mock('@/lib/url/replace-browser-url', () => ({
  replaceBrowserSearchParams: (...args: unknown[]) =>
    mockReplaceBrowserSearchParams(...args),
  replaceBrowserUrl: jest.fn(),
}));

jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: mockReplace,
    back: jest.fn(),
    prefetch: jest.fn(),
    refresh: jest.fn(),
  }),
  usePathname: () => '/my-stories',
  useSearchParams: jest.fn(() => new URLSearchParams()),
}));

const mockAppContext = {
  user: { userId: 42, name: 'Test User' } as { userId: number; name: string } | null,
  isLogin: true,
  isLoading: false,
};

jest.mock('@/contexts/context', () => ({
  useApp: () => mockAppContext,
}));

jest.mock('@/lib/api/articles', () => ({
  fetchMyArticles: jest.fn(),
  getArticle: jest.fn(),
  createArticle: jest.fn(),
  updateArticle: jest.fn(),
}));

jest.mock('@/lib/api/blog-moderation', () => ({
  BLOG_MODERATION_STATUS: {
    unpublished: 0,
    published: 1,
    rejected: 2,
    pending: 3,
    draft: 4,
  },
  fetchMyBlogs: jest.fn(),
  fetchWrittenStoryDetails: jest.fn(),
  postBlog: jest.fn(),
}));

jest.mock('@/lib/api/podcast-moderation', () => ({
  fetchPodcastManagementList: jest.fn(),
}));

jest.mock('@/lib/api/podcast-write', () => {
  const actual = jest.requireActual('@/lib/api/podcast-write') as Record<
    string,
    unknown
  >;
  return {
    ...actual,
    fetchPodcastAdminItem: jest.fn(),
    savePodcastFromForm: jest.fn(),
  };
});

jest.mock('@/lib/api/blog-engagement-client', () => ({
  getBlogEngagementBrowser: jest.fn(),
  getBlogEngagementBatchBrowser: jest.fn(),
}));

const mockUseSearchParams = useSearchParams as jest.Mock;
const mockFetchMyArticles = fetchMyArticles as jest.MockedFunction<
  typeof fetchMyArticles
>;
const mockGetArticle = getArticle as jest.MockedFunction<typeof getArticle>;
const mockCreateArticle = createArticle as jest.MockedFunction<typeof createArticle>;
const mockFetchMyBlogs =
  fetchMyBlogs as jest.MockedFunction<typeof fetchMyBlogs>;
const mockFetchWrittenStoryDetails =
  fetchWrittenStoryDetails as jest.MockedFunction<
    typeof fetchWrittenStoryDetails
  >;
const mockPostBlog = postBlog as jest.MockedFunction<typeof postBlog>;
const mockFetchPodcastManagementList =
  fetchPodcastManagementList as jest.MockedFunction<
    typeof fetchPodcastManagementList
  >;
const mockFetchPodcastAdminItem = fetchPodcastAdminItem as jest.MockedFunction<
  typeof fetchPodcastAdminItem
>;
const mockSavePodcastFromForm = savePodcastFromForm as jest.MockedFunction<
  typeof savePodcastFromForm
>;
const mockGetBlogEngagementBatchBrowser =
  getBlogEngagementBatchBrowser as jest.MockedFunction<
    typeof getBlogEngagementBatchBrowser
  >;

const sampleArticle = {
  id: 'article-uuid',
  article_id: 27,
  title: 'A Journey of Community Leadership',
  summary: 'Short',
  content: '<p>Body</p>',
  status: 'published',
  article_status: 1,
  tags: ['leadership'],
  category: 'Youth Stories',
  authorName: 'Aishwarya Singh',
  publishedAt: '2026-07-17T10:30:00.000Z',
  createdAt: '2026-07-17T10:00:00.000Z',
  engagement: {
    view_count: 15,
    like_count: 5,
    liked_by_me: false,
  },
};

const samplePendingArticle = {
  id: 'article-pending-uuid',
  article_id: 28,
  title: 'Pending Article From Create Form',
  summary: 'Short',
  content: '<p>Body</p>',
  status: 'pending',
  article_status: 3,
  tags: ['leadership'],
  category: 'Youth Stories',
  authorName: 'Aishwarya Singh',
  publishedAt: null,
  createdAt: '2026-07-24T08:00:00.000Z',
};

const sampleRejectedArticleWithZeroEngagement = {
  id: 'article-rejected-uuid',
  article_id: 29,
  title: 'Rejected Article With Zero Engagement',
  summary: 'Short',
  content: '<p>Body</p>',
  status: 'rejected',
  article_status: 2,
  tags: ['leadership'],
  category: 'Youth Stories',
  authorName: 'Aishwarya Singh',
  publishedAt: null,
  createdAt: '2026-07-26T08:00:00.000Z',
  engagement: {
    view_count: 0,
    like_count: 0,
    liked_by_me: false,
  },
};

const sampleBlog = {
  blog_id: 101,
  blog_title: 'Empowering Youth Through Skill Development',
  blog_description: '<p>Body</p>',
  category_id: 1,
  category_name: 'Youth Stories',
  blog_cover_image: '',
  posted_date: '2026-07-25T10:00:00.000Z',
  blog_status: 4,
  author_user_id: 42,
  author_user_mbp_id: 'MBP1',
  author_name: 'Rahul Singh',
  blog_post_code: 9,
};

const samplePodcast = {
  slug: 'my-journey',
  title: 'My Journey with MY Bharat',
  categories: ['Volunteering'],
  interviewer_name: 'Host',
  publish_date: '2026-07-15T10:00:00.000Z',
  status: 'active',
  views: 1200,
  likes: 300,
};

async function selectContentType(label: string) {
  const user = userEvent.setup();
  const trigger = screen.getByRole('button', {
    name: /Blog|Article|Podcast|Content Type/i,
  });
  await user.click(trigger);
  const menu = screen.getByRole('listbox', { name: 'Content Type' });
  await user.click(within(menu).getByText(label));
  return user;
}

describe('SuccessStoriesManagement', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    resetMyStoriesListCacheForTests();
    mockAppContext.user = { userId: 42, name: 'Test User' };
    mockAppContext.isLogin = true;
    mockReplace.mockClear();
    mockReplaceBrowserSearchParams.mockClear();
    mockUseSearchParams.mockReturnValue(new URLSearchParams());
    mockFetchMyArticles.mockResolvedValue({
      data: [sampleArticle, samplePendingArticle],
      meta: { page: 1, limit: 10, total: 2, totalPages: 1 },
    });
    mockFetchMyBlogs.mockResolvedValue({
      blogs: [sampleBlog],
      total: 1,
    });
    mockFetchPodcastManagementList.mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      limit: 10,
      totalPages: 1,
    });
    mockFetchPodcastAdminItem.mockReset();
    mockSavePodcastFromForm.mockReset();
    mockSavePodcastFromForm.mockResolvedValue({});
    mockGetArticle.mockResolvedValue(sampleArticle);
    mockCreateArticle.mockResolvedValue({ id: 'new-draft' });
    mockFetchWrittenStoryDetails.mockResolvedValue({
      blog: {
        ...sampleBlog,
        state: 'UTTAR PRADESH',
        district: 'LUCKNOW',
      },
      content: {} as never,
      meta: {} as never,
    });
    mockPostBlog.mockResolvedValue({ ...sampleBlog, blog_id: 999, blog_status: 4 });
    mockGetBlogEngagementBatchBrowser.mockImplementation(async (ids) => {
      const map = new Map<number, { blog_id: number; view_count: number; like_count: number; liked_by_me: boolean }>();
      for (const id of ids) {
        map.set(id, {
          blog_id: id,
          view_count: 12,
          like_count: 3,
          liked_by_me: false,
        });
      }
      return map;
    });
  });

  it('loads Blog only on mount via fetch-my-blogs with page/offset', async () => {
    render(<SuccessStoriesManagement />);
    expect(
      screen.getByRole('heading', { name: /My Stories/i }),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(sampleBlog.blog_title)).toBeInTheDocument();
    });

    expect(mockFetchMyBlogs).toHaveBeenCalledTimes(1);
    expect(mockFetchMyBlogs).toHaveBeenCalledWith(
      expect.objectContaining({
        page: 1,
        offset: 10,
      }),
    );
    expect(mockFetchMyBlogs).toHaveBeenCalledWith(
      expect.not.objectContaining({
        author_user_id: expect.anything(),
      }),
    );
    expect(mockGetBlogEngagementBatchBrowser).toHaveBeenCalledWith([
      sampleBlog.blog_id,
    ]);
    expect(mockFetchMyArticles).not.toHaveBeenCalled();
    expect(mockFetchPodcastManagementList).not.toHaveBeenCalled();
    expect(screen.queryByText(sampleArticle.title)).not.toBeInTheDocument();

    const row = screen.getByText(sampleBlog.blog_title).closest('tr');
    expect(row).not.toBeNull();
    expect(within(row as HTMLElement).getAllByText('—').length).toBeGreaterThanOrEqual(2);
  });

  it('restores Article list when mounted with ?type=article', async () => {
    mockUseSearchParams.mockReturnValue(new URLSearchParams('type=article'));
    render(<SuccessStoriesManagement />);

    await waitFor(() => {
      expect(screen.getByText(sampleArticle.title)).toBeInTheDocument();
    });

    expect(mockFetchMyArticles).toHaveBeenCalledTimes(1);
    expect(mockFetchMyArticles).toHaveBeenCalledWith(
      expect.objectContaining({
        page: 1,
        offset: 10,
      }),
    );
    expect(mockFetchMyBlogs).not.toHaveBeenCalled();
    expect(screen.queryByText(sampleBlog.blog_title)).not.toBeInTheDocument();
  });

  it('switches to Article with a single my-articles call and updates URL type', async () => {
    render(<SuccessStoriesManagement />);

    await waitFor(() => {
      expect(screen.getByText(sampleBlog.blog_title)).toBeInTheDocument();
    });

    mockFetchMyBlogs.mockClear();
    await selectContentType('Article');

    await waitFor(() => {
      expect(screen.getByText(sampleArticle.title)).toBeInTheDocument();
    });

    expect(mockReplaceBrowserSearchParams).toHaveBeenCalled();
    const tabMutator = mockReplaceBrowserSearchParams.mock.calls.at(-1)?.[0] as
      | ((params: URLSearchParams) => void)
      | undefined;
    const tabParams = new URLSearchParams();
    tabMutator?.(tabParams);
    expect(tabParams.get('type')).toBe('article');
    expect(mockReplace).not.toHaveBeenCalled();
    expect(mockFetchMyArticles).toHaveBeenCalledTimes(1);
    expect(mockFetchMyArticles).toHaveBeenCalledWith(
      expect.objectContaining({
        page: 1,
        offset: 10,
      }),
    );
    expect(mockFetchMyBlogs).not.toHaveBeenCalled();
    expect(mockFetchPodcastManagementList).not.toHaveBeenCalled();
    expect(screen.queryByText(sampleBlog.blog_title)).not.toBeInTheDocument();
    const row = screen.getByText(sampleArticle.title).closest('tr');
    expect(row).not.toBeNull();
    expect(within(row as HTMLElement).getByText('15')).toBeInTheDocument();
    expect(within(row as HTMLElement).getByText('5')).toBeInTheDocument();
  });

  it('hides views and likes for non-published articles and shows dash', async () => {
    mockFetchMyArticles.mockResolvedValueOnce({
      data: [sampleRejectedArticleWithZeroEngagement],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });

    render(<SuccessStoriesManagement />);

    await waitFor(() => {
      expect(screen.getByText(sampleBlog.blog_title)).toBeInTheDocument();
    });

    await selectContentType('Article');

    await waitFor(() => {
      expect(
        screen.getByText(sampleRejectedArticleWithZeroEngagement.title),
      ).toBeInTheDocument();
    });

    const row = screen
      .getByText(sampleRejectedArticleWithZeroEngagement.title)
      .closest('tr');
    expect(row).not.toBeNull();
    expect(within(row as HTMLElement).getAllByText('—').length).toBeGreaterThanOrEqual(2);
  });

  it('enables edit for draft blogs only and disables it for pending/published', async () => {
    render(<SuccessStoriesManagement />);

    await waitFor(() => {
      expect(screen.getByText(sampleBlog.blog_title)).toBeInTheDocument();
    });

    const blogEdit = screen.getByRole('link', {
      name: `Edit ${sampleBlog.blog_title}`,
    });
    expect(blogEdit).toHaveAttribute(
      'href',
      `/create-written-story?id=${encodeBlogIdParam(sampleBlog.blog_id)}&type=written`,
    );

    const blogDuplicate = screen.getByRole('button', {
      name: `Duplicate ${sampleBlog.blog_title}`,
    });
    expect(blogDuplicate).toBeEnabled();

    await selectContentType('Article');

    await waitFor(() => {
      expect(screen.getByText(sampleArticle.title)).toBeInTheDocument();
      expect(screen.getByText(samplePendingArticle.title)).toBeInTheDocument();
    });

    const publishedEdit = screen.getByRole('button', {
      name: `Edit ${sampleArticle.title} (available for Draft)`,
    });
    expect(publishedEdit).toBeDisabled();

    const pendingEdit = screen.getByRole('button', {
      name: `Edit ${samplePendingArticle.title} (available for Draft)`,
    });
    expect(pendingEdit).toBeDisabled();

    const articleDuplicate = screen.getByRole('button', {
      name: `Duplicate ${sampleArticle.title}`,
    });
    expect(articleDuplicate).toBeEnabled();
  });

  it('duplicates an article as draft status 4', async () => {
    render(<SuccessStoriesManagement />);

    await waitFor(() => {
      expect(screen.getByText(sampleBlog.blog_title)).toBeInTheDocument();
    });

    const user = await selectContentType('Article');

    await waitFor(() => {
      expect(screen.getByText(sampleArticle.title)).toBeInTheDocument();
    });

    await user.click(
      screen.getByRole('button', {
        name: `Duplicate ${sampleArticle.title}`,
      }),
    );

    await waitFor(() => {
      expect(mockGetArticle).toHaveBeenCalledWith(sampleArticle.id);
      expect(mockCreateArticle).toHaveBeenCalledWith(
        expect.objectContaining({
          article_status: 4,
          article_title: `Copy of ${sampleArticle.title}`,
          posted_date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        }),
      );
      expect(
        screen.getByText(/Draft copy created/i),
      ).toBeInTheDocument();
    });

    const createArg = mockCreateArticle.mock.calls[0]?.[0] as {
      posted_date: string;
    };
    expect(createArg.posted_date).not.toBe('2026-07-17');
  });

  it('duplicates a written story as draft status 4 via post-blog', async () => {
    const user = userEvent.setup();
    render(<SuccessStoriesManagement />);

    await waitFor(() => {
      expect(screen.getByText(sampleBlog.blog_title)).toBeInTheDocument();
    });

    await user.click(
      screen.getByRole('button', {
        name: `Duplicate ${sampleBlog.blog_title}`,
      }),
    );

    await waitFor(() => {
      expect(mockFetchWrittenStoryDetails).toHaveBeenCalledWith(
        String(sampleBlog.blog_id),
      );
      expect(mockPostBlog).toHaveBeenCalledWith(
        expect.objectContaining({
          blog_status: 4,
          blog_title: `Copy of ${sampleBlog.blog_title}`,
          posted_date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
          author_state: 'UTTAR PRADESH',
          author_district: 'LUCKNOW',
        }),
      );
      expect(mockFetchMyBlogs.mock.calls.length).toBeGreaterThan(1);
      expect(
        screen.getByText(
          `Draft copy created for “Copy of ${sampleBlog.blog_title}”.`,
        ),
      ).toBeInTheDocument();
    });
  });

  it('invalidates written list cache when edit is clicked', async () => {
    const user = userEvent.setup();
    writeMyStoriesListCache(
      buildMyStoriesListCacheKey({
        type: 'written',
        page: 1,
        pageSize: 10,
        filters: {
          category: [],
          status: [],
          dateFrom: '',
          dateTo: '',
        },
        authorUserId: '42',
      }),
      {
        rows: mapBlogsToAdminStoryRows([sampleBlog]),
        listTotal: 1,
      },
    );

    render(<SuccessStoriesManagement />);

    await waitFor(() => {
      expect(screen.getByText(sampleBlog.blog_title)).toBeInTheDocument();
    });

    expect(isMyStoriesListCacheStale('written')).toBe(false);

    await user.click(
      screen.getByRole('link', {
        name: `Edit ${sampleBlog.blog_title}`,
      }),
    );

    expect(isMyStoriesListCacheStale('written')).toBe(true);
  });

  it('applies additive UX4G classes on create CTA, table, status, and actions', async () => {
    render(<SuccessStoriesManagement />);

    await waitFor(() => {
      expect(screen.getByText(sampleBlog.blog_title)).toBeInTheDocument();
    });

    const createBtn = screen.getByRole('button', { name: /Create New Story/i });
    expect(createBtn.className).toMatch(/ux4g-btn/);
    expect(createBtn.className).toMatch(/ux4g-btn-primary/);
    expect(createBtn.className).toMatch(/ux4g-btn-md/);

    const contentTypeFilter = screen.getByRole('button', {
      name: /Blog/i,
    });
    expect(contentTypeFilter.className).toMatch(/ux4g-btn-outline-primary/);

    const heading = screen.getByRole('heading', {
      name: /My Stories/i,
    });
    expect(heading.className).toMatch(/ux4g-text/);
    expect(heading.className).toMatch(/ux4g-fs-28/);

    const table = screen.getByRole('table', { name: /Success stories list/i });
    expect(table.className).toMatch(/ux4g-table/);
    expect(table.parentElement?.className).toMatch(/ux4g-table-responsive/);

    const firstStatus = screen.getAllByText('Draft')[0];
    expect(firstStatus.className).toMatch(/ux4g-tag-tonal/);

    const viewBtn = screen.getByRole('link', {
      name: `View ${sampleBlog.blog_title}`,
    });
    expect(viewBtn.className).toMatch(/ux4g-icon-btn/);
    expect(viewBtn.className).toMatch(/ux4g-icon-btn-outline-primary/);
    expect(viewBtn.className).toMatch(/ux4g-icon-btn-sm/);

    const pageSizeSelect = screen.getByLabelText(/Items per page/i);
    expect(
      pageSizeSelect.closest('.ux4g-page-size-select-wrapper'),
    ).not.toBeNull();
  });

  it('loads live podcasts and shows them when Content Type is Podcast', async () => {
    mockFetchPodcastManagementList.mockResolvedValue({
      items: [
        {
          slug: samplePodcast.slug,
          title: samplePodcast.title,
          categories: samplePodcast.categories,
          likes: samplePodcast.likes,
          views: samplePodcast.views,
          publish_date: samplePodcast.publish_date,
          status: 'active',
        },
      ],
      total: 1,
      page: 1,
      limit: 10,
      totalPages: 1,
    });

    render(<SuccessStoriesManagement />);

    await waitFor(() => {
      expect(screen.getByText(sampleBlog.blog_title)).toBeInTheDocument();
    });

    mockFetchMyBlogs.mockClear();
    mockFetchMyArticles.mockClear();
    await selectContentType('Podcast');

    await waitFor(() => {
      expect(screen.queryByText(sampleBlog.blog_title)).not.toBeInTheDocument();
      expect(screen.getByText(samplePodcast.title)).toBeInTheDocument();
    });

    expect(mockFetchPodcastManagementList).toHaveBeenCalledTimes(1);
    expect(mockFetchPodcastManagementList).toHaveBeenCalledWith(
      expect.objectContaining({
        page: 1,
        pageSize: 10,
      }),
    );
    expect(mockFetchMyArticles).not.toHaveBeenCalled();
    expect(mockFetchMyBlogs).not.toHaveBeenCalled();

    const viewLink = screen.getByRole('link', {
      name: `View ${samplePodcast.title}`,
    });
    expect(viewLink).toHaveAttribute(
      'href',
      '/podcasts/my-journey?from=management&type=podcast',
    );
    expect(
      screen.queryByRole('link', { name: `Edit ${samplePodcast.title}` }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', {
        name: new RegExp(`^Edit ${samplePodcast.title}`),
      }),
    ).not.toBeInTheDocument();
  });

  it('fetches articles once after the user profile is available', async () => {
    mockAppContext.user = null;
    mockAppContext.isLogin = false;
    mockUseSearchParams.mockReturnValue(new URLSearchParams('type=article'));

    const { rerender } = render(<SuccessStoriesManagement />);

    expect(mockFetchMyArticles).not.toHaveBeenCalled();

    mockAppContext.user = { userId: 42, name: 'Test User' };
    mockAppContext.isLogin = true;
    rerender(<SuccessStoriesManagement />);

    await waitFor(() => {
      expect(screen.getByText(sampleArticle.title)).toBeInTheDocument();
    });
    expect(mockFetchMyArticles).toHaveBeenCalledTimes(1);
    expect(mockFetchMyArticles).toHaveBeenCalledWith(
      expect.objectContaining({
        page: 1,
        offset: 10,
      }),
    );
  });

  it('fetches podcasts once after the user profile is available', async () => {
    mockAppContext.user = null;
    mockAppContext.isLogin = false;
    mockUseSearchParams.mockReturnValue(new URLSearchParams('type=podcast'));
    mockFetchPodcastManagementList.mockResolvedValue({
      items: [
        {
          slug: samplePodcast.slug,
          title: samplePodcast.title,
          categories: samplePodcast.categories,
          publish_date: samplePodcast.publish_date,
          status: '4',
        },
      ],
      total: 1,
      page: 1,
      limit: 10,
      totalPages: 1,
    });

    const { rerender } = render(<SuccessStoriesManagement />);

    expect(mockFetchPodcastManagementList).not.toHaveBeenCalled();

    mockAppContext.user = { userId: 42, name: 'Test User' };
    mockAppContext.isLogin = true;
    rerender(<SuccessStoriesManagement />);

    await waitFor(() => {
      expect(screen.getByText(samplePodcast.title)).toBeInTheDocument();
    });
    expect(mockFetchPodcastManagementList).toHaveBeenCalledTimes(1);
    expect(mockFetchPodcastManagementList).toHaveBeenCalledWith(
      expect.objectContaining({
        page: 1,
        pageSize: 10,
      }),
    );
  });

  it('duplicates a podcast as a new draft', async () => {
    mockFetchPodcastManagementList.mockResolvedValue({
      items: [
        {
          encoded_id: 'pod-enc-1',
          slug: samplePodcast.slug,
          title: samplePodcast.title,
          categories: samplePodcast.categories,
          likes: samplePodcast.likes,
          views: samplePodcast.views,
          publish_date: samplePodcast.publish_date,
          status: 'active',
        },
      ],
      total: 1,
      page: 1,
      limit: 10,
      totalPages: 1,
    });
    mockFetchPodcastAdminItem.mockResolvedValue({
      encoded_id: 'pod-enc-1',
      title: samplePodcast.title,
      short_description: 'A short intro to the episode.',
      description: '<!--ss-category:Volunteering-->\n<p>About the episode</p>',
      video_link: 'https://youtu.be/abc123',
      thumbnail: 'https://cdn.test/thumb.jpg',
      status: 'active',
    });

    render(<SuccessStoriesManagement />);

    await waitFor(() => {
      expect(screen.getByText(sampleBlog.blog_title)).toBeInTheDocument();
    });

    const user = await selectContentType('Podcast');

    await waitFor(() => {
      expect(screen.getByText(samplePodcast.title)).toBeInTheDocument();
    });

    await user.click(
      screen.getByRole('button', {
        name: `Duplicate ${samplePodcast.title}`,
      }),
    );

    await waitFor(() => {
      expect(mockFetchPodcastAdminItem).toHaveBeenCalledWith('pod-enc-1');
      expect(mockSavePodcastFromForm).toHaveBeenCalledWith(
        expect.objectContaining({
          mode: 'draft',
          title: `Copy of ${samplePodcast.title}`,
          podcastLink: 'https://youtu.be/abc123',
          shortDescription: 'A short intro to the episode.',
        }),
      );
      expect(screen.getByText(/Draft copy created/i)).toBeInTheDocument();
    });
  });

  it('syncs URL from session tab cache when type param is missing', async () => {
    sessionStorage.setItem(MY_STORIES_TYPE_STORAGE_KEY, 'article');
    mockUseSearchParams.mockReturnValue(new URLSearchParams());

    render(<SuccessStoriesManagement />);

    await waitFor(() => {
      expect(mockReplaceBrowserSearchParams).toHaveBeenCalled();
    });
    const syncMutator = mockReplaceBrowserSearchParams.mock.calls[0][0] as
      (params: URLSearchParams) => void;
    const syncParams = new URLSearchParams();
    syncMutator(syncParams);
    expect(syncParams.get('type')).toBe('article');
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('skips blog list fetch when a valid cache snapshot exists', async () => {
    const blogRows = mapBlogsToAdminStoryRows([sampleBlog]);
    writeMyStoriesListCache(
      buildMyStoriesListCacheKey({
        type: 'written',
        page: 1,
        pageSize: 10,
        filters: {
          category: [],
          status: [],
          dateFrom: '',
          dateTo: '',
        },
        authorUserId: '42',
      }),
      { rows: blogRows, listTotal: 1 },
    );

    render(<SuccessStoriesManagement />);

    await waitFor(() => {
      expect(screen.getByText(sampleBlog.blog_title)).toBeInTheDocument();
    });

    expect(mockFetchMyBlogs).not.toHaveBeenCalled();
    expect(mockGetBlogEngagementBatchBrowser).not.toHaveBeenCalled();
  });

  it('refetches articles when msg param invalidates cache', async () => {
    mockUseSearchParams.mockReturnValue(
      new URLSearchParams('type=article&msg=Saved'),
    );
    const articleRow = mapArticleToAdminStoryRow(sampleArticle);
    if (!articleRow) throw new Error('expected article row');

    writeMyStoriesListCache(
      buildMyStoriesListCacheKey({
        type: 'article',
        page: 1,
        pageSize: 10,
        filters: {
          category: [],
          status: [],
          dateFrom: '',
          dateTo: '',
        },
        authorUserId: '42',
      }),
      { rows: [articleRow], listTotal: 1 },
    );

    render(<SuccessStoriesManagement />);

    await waitFor(() => {
      expect(mockFetchMyArticles).toHaveBeenCalled();
    });
  });

  it('maps API return messages to app-authored toast copy', async () => {
    mockUseSearchParams.mockReturnValue(
      new URLSearchParams('type=written&msg=Blog%20queued%20for%20approval'),
    );

    render(<SuccessStoriesManagement />);

    await waitFor(() => {
      expect(
        screen.getByText('Blog submitted for review successfully.'),
      ).toBeInTheDocument();
      expect(
        screen.queryByText('Blog queued for approval'),
      ).not.toBeInTheDocument();
    });
  });

  it('filters image galleries and videos separately', async () => {
    const pendingMedia = saveStoredMediaItem({
      title: 'Youth Rally Album',
      description: 'Photos from rally',
      categories: ['Volunteering'],
      files: [{ id: 'f1', name: 'Event.jpg', sizeLabel: '1.0 MB' }],
      creatorName: 'Sneha Verma',
      creatorType: 'MY Bharat Volunteer',
      state: '',
      district: '',
      publishDate: '2026-07-15',
      status: 'Pending',
      authorUserId: '42',
    });
    const draftMedia = saveStoredMediaItem({
      title: 'Draft Media Album',
      description: 'Draft media description.',
      categories: ['Volunteering'],
      files: [{ id: 'f2', name: 'Draft.jpg', sizeLabel: '1.0 MB' }],
      creatorName: 'Sneha Verma',
      creatorType: 'MY Bharat Volunteer',
      state: '',
      district: '',
      publishDate: '2026-07-15',
      status: 'Draft',
      authorUserId: '42',
    });
    const videoMedia = saveStoredMediaItem({
      mediaType: 'video_gallery',
      title: 'Youth Rally Video',
      description: 'Video highlights.',
      categories: ['Volunteering'],
      files: [],
      videoSource: 'url',
      videoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      creatorName: 'Sneha Verma',
      creatorType: 'MY Bharat Volunteer',
      state: '',
      district: '',
      publishDate: '2026-07-15',
      status: 'Pending',
      authorUserId: '42',
    });

    const user = userEvent.setup();
    render(<SuccessStoriesManagement />);

    await waitFor(() => {
      expect(screen.getByText(sampleBlog.blog_title)).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Blog/i }));
    const listbox = screen.getByRole('listbox', { name: 'Content Type' });
    expect(within(listbox).getByText('Article')).toBeInTheDocument();
    expect(within(listbox).getByText('Blog')).toBeInTheDocument();
    expect(within(listbox).getByText('Podcast')).toBeInTheDocument();
    expect(within(listbox).getByText('Reels')).toBeInTheDocument();
    expect(within(listbox).getByText('Image Gallery')).toBeInTheDocument();
    expect(within(listbox).getByText('Video')).toBeInTheDocument();
    expect(within(listbox).queryByText('Media')).not.toBeInTheDocument();

    await user.click(within(listbox).getByText('Image Gallery'));

    await waitFor(() => {
      expect(screen.getByText('Youth Rally Album')).toBeInTheDocument();
    });
    expect(
      screen.getByRole('link', { name: 'View Youth Rally Album' }).closest('tr'),
    ).toHaveTextContent('Image Gallery');
    expect(screen.getByText('Draft Media Album')).toBeInTheDocument();
    expect(screen.queryByText('Youth Rally Video')).not.toBeInTheDocument();
    expect(screen.getAllByText('Pending')).toHaveLength(1);
    expect(
      screen.getByRole('link', { name: 'View Youth Rally Album' }),
    ).toHaveAttribute(
      'href',
      `/gallery/${encodeURIComponent(pendingMedia.id)}?from=management&type=media`,
    );
    expect(
      screen.getByRole('link', { name: 'View Draft Media Album' }),
    ).toHaveAttribute(
      'href',
      `/gallery/${encodeURIComponent(draftMedia.id)}?from=management&type=media`,
    );
    expect(
      screen.getByRole('button', {
        name: 'Edit Youth Rally Album (available for Draft)',
      }),
    ).toBeDisabled();
    expect(
      screen.getByRole('link', { name: 'Edit Draft Media Album' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Image Gallery/i }));
    const videoListbox = screen.getByRole('listbox', { name: 'Content Type' });
    await user.click(within(videoListbox).getByText('Video'));

    await waitFor(() => {
      expect(screen.getByText('Youth Rally Video')).toBeInTheDocument();
    });
    expect(
      screen.getByRole('link', { name: 'View Youth Rally Video' }).closest('tr'),
    ).toHaveTextContent('Video');
    expect(screen.queryByText('Youth Rally Album')).not.toBeInTheDocument();
    expect(screen.queryByText('Draft Media Album')).not.toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'View Youth Rally Video' }),
    ).toHaveAttribute(
      'href',
      `/videos/${encodeURIComponent(videoMedia.id)}?from=management&type=media`,
    );
  });
});
