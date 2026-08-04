import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { SuccessStoriesManagement } from '@/components/admin/management/SuccessStoriesManagement';
import { getArticlesEngagementMap, listArticles } from '@/lib/api/articles';
import { fetchBlogModerationList } from '@/lib/api/blog-moderation';
import { getPodcastApiItems } from '@/lib/api/podcasts';
import { fetchPodcastEpisodesInBrowser } from '@/lib/api/podcasts-browser';

jest.mock('@/lib/api/articles', () => ({
  listArticles: jest.fn(),
  getArticlesEngagementMap: jest.fn(),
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
  tags: ['leadership'],
  category: 'Youth Stories',
  authorName: 'Aishwarya Singh',
  publishedAt: '2026-07-17T10:30:00.000Z',
  createdAt: '2026-07-17T10:00:00.000Z',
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
      data: [sampleArticle],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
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
  });

  it('renders Article and Written Story rows from separate APIs', async () => {
    render(<SuccessStoriesManagement />);
    expect(
      screen.getByRole('heading', { name: /Success Stories Management/i }),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(sampleArticle.title)).toBeInTheDocument();
      expect(screen.getByText(sampleBlog.blog_title)).toBeInTheDocument();
    });

    expect(mockListArticles).toHaveBeenCalled();
    expect(mockFetchBlogModerationList).toHaveBeenCalled();
    expect(screen.getByText('Article')).toBeInTheDocument();
    expect(screen.getAllByText('Written Story').length).toBeGreaterThan(0);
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
      name: /Success Stories Management/i,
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
