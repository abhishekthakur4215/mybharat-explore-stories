import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { SuccessStoriesManagement } from '@/components/admin/management/SuccessStoriesManagement';
import {
  createArticle,
  getArticle,
  getArticlesEngagementMap,
  listArticles,
} from '@/lib/api/articles';
import { fetchBlogModerationList } from '@/lib/api/blog-moderation';
import { getPodcastApiItems } from '@/lib/api/podcasts';
import { fetchPodcastEpisodesInBrowser } from '@/lib/api/podcasts-browser';

jest.mock('@/lib/api/articles', () => ({
  listArticles: jest.fn(),
  getArticlesEngagementMap: jest.fn(),
  getArticle: jest.fn(),
  createArticle: jest.fn(),
  updateArticle: jest.fn(),
}));

jest.mock('@/lib/api/blog-moderation', () => ({
  fetchBlogModerationList: jest.fn(),
}));

jest.mock('@/lib/api/podcasts', () => ({
  getPodcastApiItems: jest.fn(),
}));

jest.mock('@/lib/api/podcasts-browser', () => ({
  fetchPodcastEpisodesInBrowser: jest.fn(),
}));

const mockListArticles = listArticles as jest.MockedFunction<typeof listArticles>;
const mockGetArticlesEngagementMap =
  getArticlesEngagementMap as jest.MockedFunction<typeof getArticlesEngagementMap>;
const mockGetArticle = getArticle as jest.MockedFunction<typeof getArticle>;
const mockCreateArticle = createArticle as jest.MockedFunction<typeof createArticle>;
const mockFetchBlogModerationList =
  fetchBlogModerationList as jest.MockedFunction<typeof fetchBlogModerationList>;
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
  author_user_id: 1,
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

describe('SuccessStoriesManagement', () => {
  beforeEach(() => {
    mockListArticles.mockResolvedValue({
      data: [sampleArticle, samplePendingArticle],
      meta: { page: 1, limit: 10, total: 2, totalPages: 1 },
    });
    mockGetArticlesEngagementMap.mockResolvedValue(
      new Map([
        [
          '27',
          {
            article_id: 27,
            view_count: 15,
            like_count: 5,
            liked_by_me: false,
          },
        ],
      ]),
    );
    mockFetchBlogModerationList.mockResolvedValue({
      blogs: [sampleBlog],
      total: 1,
    });
    mockGetPodcastApiItems.mockResolvedValue([samplePodcast]);
    mockFetchPodcastEpisodesInBrowser.mockResolvedValue([]);
    mockGetArticle.mockResolvedValue(sampleArticle);
    mockCreateArticle.mockResolvedValue({ id: 'new-draft' });
  });

  it('renders Article and Written Story rows from separate APIs', async () => {
    render(<SuccessStoriesManagement />);
    expect(
      screen.getByRole('heading', { name: /My Stories/i }),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(sampleArticle.title)).toBeInTheDocument();
      expect(screen.getByText(sampleBlog.blog_title)).toBeInTheDocument();
    });

    expect(mockListArticles).toHaveBeenCalled();
    expect(mockFetchBlogModerationList).toHaveBeenCalled();
    expect(screen.getAllByText('Article').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Written Story').length).toBeGreaterThan(0);
  });

  it('orders mixed types by date newest first (not Article then Blog)', async () => {
    render(<SuccessStoriesManagement />);

    await waitFor(() => {
      expect(screen.getByText(sampleArticle.title)).toBeInTheDocument();
      expect(screen.getByText(sampleBlog.blog_title)).toBeInTheDocument();
      expect(screen.getByText(samplePodcast.title)).toBeInTheDocument();
    });

    const titles = screen
      .getAllByRole('row')
      .slice(1)
      .map((row) => row.querySelector('td:nth-child(2)')?.textContent?.trim())
      .filter(Boolean);

    // Blog 25 Jul > Pending article 24 Jul > Published article 17 Jul > Podcast 15 Jul
    expect(titles).toEqual([
      sampleBlog.blog_title,
      samplePendingArticle.title,
      sampleArticle.title,
      samplePodcast.title,
    ]);
  });

  it('hydrates article view/like counts from engagement API', async () => {
    render(<SuccessStoriesManagement />);

    await waitFor(() => {
      expect(screen.getByText(sampleArticle.title)).toBeInTheDocument();
    });

    await waitFor(() => {
      expect(mockGetArticlesEngagementMap).toHaveBeenCalled();
      expect(screen.getByText('15')).toBeInTheDocument();
      expect(screen.getByText('5')).toBeInTheDocument();
    });
  });

  it('enables edit for pending articles and duplicate for articles only', async () => {
    render(<SuccessStoriesManagement />);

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
      `/create-written-story?id=${encodeURIComponent(samplePendingArticle.id)}`,
    );

    const blogEdit = screen.getByRole('button', {
      name: `Edit ${sampleBlog.blog_title} (articles only)`,
    });
    expect(blogEdit).toBeDisabled();

    const articleDuplicate = screen.getByRole('button', {
      name: `Duplicate ${sampleArticle.title}`,
    });
    expect(articleDuplicate).toBeEnabled();

    const blogDuplicate = screen.getByRole('button', {
      name: `Duplicate ${sampleBlog.blog_title} (articles only)`,
    });
    expect(blogDuplicate).toBeDisabled();
  });

  it('duplicates an article as draft status 4', async () => {
    const user = userEvent.setup();
    render(<SuccessStoriesManagement />);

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
          article_title: sampleArticle.title,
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
      expect(screen.getByText(sampleArticle.title)).toBeInTheDocument();
    });

    const createBtn = screen.getByRole('button', { name: /Create New Story/i });
    expect(createBtn.className).toMatch(/ux4g-btn/);
    expect(createBtn.className).toMatch(/ux4g-btn-primary/);
    expect(createBtn.className).toMatch(/ux4g-btn-md/);

    const contentTypeFilter = screen.getByRole('button', {
      name: /Content Type/i,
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

    const firstStatus = screen.getAllByText('Published')[0];
    expect(firstStatus.className).toMatch(/ux4g-tag-tonal-neutral/);

    const viewBtn = screen.getByRole('link', {
      name: `View ${sampleArticle.title}`,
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
    const user = userEvent.setup();
    render(<SuccessStoriesManagement />);

    await waitFor(() => {
      expect(screen.getByText(sampleArticle.title)).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Content Type/i }));
    const menu = screen.getByRole('group', { name: 'Content Type' });
    await user.click(within(menu).getByText('Podcast'));

    await waitFor(() => {
      expect(screen.queryByText(sampleArticle.title)).not.toBeInTheDocument();
      expect(screen.getByText(samplePodcast.title)).toBeInTheDocument();
    });

    const viewLink = screen.getByRole('link', {
      name: `View ${samplePodcast.title}`,
    });
    expect(viewLink).toHaveAttribute(
      'href',
      '/podcasts/my-journey?from=management',
    );
  });
});
