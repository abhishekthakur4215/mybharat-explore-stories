import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useSearchParams } from 'next/navigation';

import { SuccessStoriesManagement } from '@/components/admin/management/SuccessStoriesManagement';
import {
  createArticle,
  fetchMyArticles,
  getArticle,
} from '@/lib/api/articles';
import {
  fetchBlogModerationList,
  fetchWrittenStoryDetails,
  postBlog,
} from '@/lib/api/blog-moderation';
import { getPodcastApiItems } from '@/lib/api/podcasts';
import { fetchPodcastEpisodesInBrowser } from '@/lib/api/podcasts-browser';
import { encodeArticleIdParam, encodeBlogIdParam } from '@/lib/id-crypto';

const mockReplace = jest.fn();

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

jest.mock('@/contexts/context', () => ({
  useApp: () => ({
    user: { userId: 42, name: 'Test User' },
    isLogin: true,
    isLoading: false,
  }),
}));

jest.mock('@/lib/api/articles', () => ({
  fetchMyArticles: jest.fn(),
  getArticle: jest.fn(),
  createArticle: jest.fn(),
  updateArticle: jest.fn(),
}));

jest.mock('@/lib/api/blog-moderation', () => ({
  fetchBlogModerationList: jest.fn(),
  fetchWrittenStoryDetails: jest.fn(),
  postBlog: jest.fn(),
}));

jest.mock('@/lib/api/podcasts', () => ({
  getPodcastApiItems: jest.fn(),
}));

jest.mock('@/lib/api/podcasts-browser', () => ({
  fetchPodcastEpisodesInBrowser: jest.fn(),
}));

const mockUseSearchParams = useSearchParams as jest.Mock;
const mockFetchMyArticles = fetchMyArticles as jest.MockedFunction<
  typeof fetchMyArticles
>;
const mockGetArticle = getArticle as jest.MockedFunction<typeof getArticle>;
const mockCreateArticle = createArticle as jest.MockedFunction<typeof createArticle>;
const mockFetchBlogModerationList =
  fetchBlogModerationList as jest.MockedFunction<typeof fetchBlogModerationList>;
const mockFetchWrittenStoryDetails =
  fetchWrittenStoryDetails as jest.MockedFunction<
    typeof fetchWrittenStoryDetails
  >;
const mockPostBlog = postBlog as jest.MockedFunction<typeof postBlog>;
const mockGetPodcastApiItems = getPodcastApiItems as jest.MockedFunction<
  typeof getPodcastApiItems
>;
const mockFetchPodcastEpisodesInBrowser =
  fetchPodcastEpisodesInBrowser as jest.MockedFunction<
    typeof fetchPodcastEpisodesInBrowser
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

const sampleBlog = {
  blog_id: 101,
  blog_title: 'Empowering Youth Through Skill Development',
  blog_description: '<p>Body</p>',
  category_id: 1,
  category_name: 'Youth Stories',
  blog_cover_image: '',
  posted_date: '2026-07-25T10:00:00.000Z',
  blog_status: 3,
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
    name: /Written Story|Article|Podcast|Content Type/i,
  });
  await user.click(trigger);
  const menu = screen.getByRole('group', { name: 'Content Type' });
  await user.click(within(menu).getByText(label));
  return user;
}

describe('SuccessStoriesManagement', () => {
  beforeEach(() => {
    mockReplace.mockClear();
    mockUseSearchParams.mockReturnValue(new URLSearchParams());
    mockFetchMyArticles.mockResolvedValue({
      data: [sampleArticle, samplePendingArticle],
      meta: { page: 1, limit: 10, total: 2, totalPages: 1 },
    });
    mockFetchBlogModerationList.mockResolvedValue({
      blogs: [sampleBlog],
      total: 1,
    });
    mockGetPodcastApiItems.mockResolvedValue([samplePodcast]);
    mockFetchPodcastEpisodesInBrowser.mockResolvedValue([]);
    mockGetArticle.mockResolvedValue(sampleArticle);
    mockCreateArticle.mockResolvedValue({ id: 'new-draft' });
    mockFetchWrittenStoryDetails.mockResolvedValue({
      blog: sampleBlog,
      content: {} as never,
      meta: {} as never,
    });
    mockPostBlog.mockResolvedValue({ ...sampleBlog, blog_id: 999, blog_status: 4 });
  });

  it('loads Written Story (blog) only on mount with author_user_id and page/offset', async () => {
    render(<SuccessStoriesManagement />);
    expect(
      screen.getByRole('heading', { name: /My Stories/i }),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(sampleBlog.blog_title)).toBeInTheDocument();
    });

    expect(mockFetchBlogModerationList).toHaveBeenCalledTimes(1);
    expect(mockFetchBlogModerationList).toHaveBeenCalledWith(
      expect.objectContaining({
        page: 1,
        offset: 10,
        author_user_id: '42',
      }),
    );
    expect(mockFetchMyArticles).not.toHaveBeenCalled();
    expect(mockGetPodcastApiItems).not.toHaveBeenCalled();
    expect(screen.queryByText(sampleArticle.title)).not.toBeInTheDocument();
  });

  it('restores Article list when mounted with ?type=article', async () => {
    mockUseSearchParams.mockReturnValue(new URLSearchParams('type=article'));
    render(<SuccessStoriesManagement />);

    await waitFor(() => {
      expect(screen.getByText(sampleArticle.title)).toBeInTheDocument();
    });

    expect(mockFetchMyArticles).toHaveBeenCalled();
    expect(mockFetchBlogModerationList).not.toHaveBeenCalled();
    expect(screen.queryByText(sampleBlog.blog_title)).not.toBeInTheDocument();
  });

  it('switches to Article with a single my-articles call and updates URL type', async () => {
    render(<SuccessStoriesManagement />);

    await waitFor(() => {
      expect(screen.getByText(sampleBlog.blog_title)).toBeInTheDocument();
    });

    mockFetchBlogModerationList.mockClear();
    await selectContentType('Article');

    await waitFor(() => {
      expect(screen.getByText(sampleArticle.title)).toBeInTheDocument();
    });

    expect(mockReplace).toHaveBeenCalledWith('/my-stories?type=article');
    expect(mockFetchMyArticles).toHaveBeenCalledTimes(1);
    expect(mockFetchMyArticles).toHaveBeenCalledWith(
      expect.objectContaining({
        page: 1,
        offset: 10,
      }),
    );
    expect(mockFetchBlogModerationList).not.toHaveBeenCalled();
    expect(mockGetPodcastApiItems).not.toHaveBeenCalled();
    expect(screen.queryByText(sampleBlog.blog_title)).not.toBeInTheDocument();
  });

  it('shows article view/like placeholders when my-articles has no engagement', async () => {
    mockFetchMyArticles.mockResolvedValueOnce({
      data: [
        {
          ...sampleArticle,
          engagement: undefined,
        },
      ],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });

    render(<SuccessStoriesManagement />);

    await waitFor(() => {
      expect(screen.getByText(sampleBlog.blog_title)).toBeInTheDocument();
    });

    await selectContentType('Article');

    await waitFor(() => {
      expect(screen.getByText(sampleArticle.title)).toBeInTheDocument();
    });

    const row = screen.getByText(sampleArticle.title).closest('tr');
    expect(row).not.toBeNull();
    expect(within(row as HTMLElement).getAllByText('—').length).toBeGreaterThan(0);
  });

  it('enables edit for pending articles and pending/draft blogs', async () => {
    render(<SuccessStoriesManagement />);

    await waitFor(() => {
      expect(screen.getByText(sampleBlog.blog_title)).toBeInTheDocument();
    });

    const blogEdit = screen.getByRole('link', {
      name: `Edit ${sampleBlog.blog_title}`,
    });
    expect(blogEdit).toHaveAttribute(
      'href',
      `/create-written-story?id=${encodeBlogIdParam(sampleBlog.blog_id)}`,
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
      name: `Edit ${sampleArticle.title} (available for Pending or Draft only)`,
    });
    expect(publishedEdit).toBeDisabled();

    const pendingEdit = screen.getByRole('link', {
      name: `Edit ${samplePendingArticle.title}`,
    });
    expect(pendingEdit).toHaveAttribute(
      'href',
      `/create-written-story?id=${encodeArticleIdParam(samplePendingArticle.article_id)}`,
    );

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
        }),
      );
      expect(
        screen.getByText(/Draft copy created/i),
      ).toBeInTheDocument();
    });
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
      name: /Written Story/i,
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

    const firstStatus = screen.getAllByText('Pending')[0];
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
    render(<SuccessStoriesManagement />);

    await waitFor(() => {
      expect(screen.getByText(sampleBlog.blog_title)).toBeInTheDocument();
    });

    mockFetchBlogModerationList.mockClear();
    mockFetchMyArticles.mockClear();
    await selectContentType('Podcast');

    await waitFor(() => {
      expect(screen.queryByText(sampleBlog.blog_title)).not.toBeInTheDocument();
      expect(screen.getByText(samplePodcast.title)).toBeInTheDocument();
    });

    expect(mockGetPodcastApiItems).toHaveBeenCalled();
    expect(mockFetchMyArticles).not.toHaveBeenCalled();
    expect(mockFetchBlogModerationList).not.toHaveBeenCalled();

    const viewLink = screen.getByRole('link', {
      name: `View ${samplePodcast.title}`,
    });
    expect(viewLink).toHaveAttribute(
      'href',
      '/podcasts/my-journey?from=management&type=podcast',
    );
  });
});
