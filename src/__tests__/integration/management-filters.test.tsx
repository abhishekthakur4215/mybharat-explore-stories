import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useSearchParams } from 'next/navigation';

import { SuccessStoriesManagement } from '@/components/admin/management/SuccessStoriesManagement';
import { sampleBlogItem } from '@/fixtures/blog';
import { fetchMyBlogs } from '@/lib/api/blog-moderation';
import { getBlogEngagementBatchBrowser } from '@/lib/api/blog-engagement-client';
import type { BlogApiItem } from '@/types/blog';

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
  fetchPodcastManagementList: jest.fn().mockResolvedValue({
    items: [],
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
  }),
}));

jest.mock('@/lib/api/articles-engagement-client', () => ({
  getArticleEngagementBrowser: jest.fn(),
}));

jest.mock('@/lib/api/blog-engagement-client', () => ({
  getBlogEngagementBrowser: jest.fn(),
  getBlogEngagementBatchBrowser: jest.fn(),
}));

jest.mock('@/lib/api/written-story-categories', () => ({
  getWrittenStoryCategoryNames: jest.fn().mockResolvedValue([]),
  getWrittenStoryCategoryTagsMap: jest.fn().mockResolvedValue({}),
}));

const mockUseSearchParams = useSearchParams as jest.Mock;
const mockFetchMyBlogs =
  fetchMyBlogs as jest.MockedFunction<typeof fetchMyBlogs>;
const mockGetBlogEngagementBatchBrowser =
  getBlogEngagementBatchBrowser as jest.MockedFunction<
    typeof getBlogEngagementBatchBrowser
  >;

<<<<<<< HEAD
function makeBlogItem(
  overrides: Pick<
    BlogApiItem,
    'blog_id' | 'blog_title' | 'blog_status' | 'category_name' | 'author_name' | 'posted_date'
  >,
): BlogApiItem {
  return {
    blog_description: '',
    category_id: 1,
    blog_cover_image: '',
    author_user_id: 42,
    author_user_mbp_id: 'MBP42',
    blog_post_code: overrides.blog_id,
    ...overrides,
  };
}

const publishedBlog = makeBlogItem({
=======
function managementBlog(
  patch: Pick<
    BlogApiItem,
  'blog_id' | 'blog_title' | 'blog_status' | 'category_name' | 'author_name' | 'posted_date'
  >,
): BlogApiItem {
  return { ...sampleBlogItem, ...patch };
}

const publishedBlog = managementBlog({
>>>>>>> 9de1d47ae17c0f11e65029295478239598539bea
  blog_id: 1,
  blog_title: 'Learning Today, Leading Tomorrow',
  blog_status: 1,
  category_name: 'Health Tech',
  author_name: 'Author One',
  posted_date: '2026-07-15',
});

<<<<<<< HEAD
const draftBlogOne = makeBlogItem({
=======
const draftBlogOne = managementBlog({
>>>>>>> 9de1d47ae17c0f11e65029295478239598539bea
  blog_id: 2,
  blog_title: 'Tech Innovations Transforming Healthcare',
  blog_status: 4,
  category_name: 'Health Tech',
  author_name: 'Author Two',
  posted_date: '2026-07-10',
});

<<<<<<< HEAD
const draftBlogTwo = makeBlogItem({
=======
const draftBlogTwo = managementBlog({
>>>>>>> 9de1d47ae17c0f11e65029295478239598539bea
  blog_id: 3,
  blog_title: 'The Future of Renewable Energy',
  blog_status: 4,
  category_name: 'Environment',
  author_name: 'Author Three',
  posted_date: '2026-07-08',
});

const allBlogs = [publishedBlog, draftBlogOne, draftBlogTwo];

describe('management filters integration', () => {
  beforeEach(() => {
    mockUseSearchParams.mockReturnValue(new URLSearchParams());
    mockFetchMyBlogs.mockImplementation(async (payload) => {
      const statuses = payload.blog_status ?? [];
      const blogs =
        statuses.length > 0
          ? allBlogs.filter((item) => statuses.includes(item.blog_status))
          : allBlogs;
      return { blogs, total: blogs.length };
    });
    mockGetBlogEngagementBatchBrowser.mockResolvedValue(new Map());
  });

  it('filters draft rows via status multi-select', async () => {
    const user = userEvent.setup();
    render(<SuccessStoriesManagement />);

    await waitFor(() => {
      expect(
        screen.getByText('Learning Today, Leading Tomorrow'),
      ).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /^Status$/i }));
    await user.click(
      within(screen.getByRole('listbox', { name: 'Status' })).getByText('Draft'),
    );

    await waitFor(() => {
      expect(mockFetchMyBlogs).toHaveBeenLastCalledWith(
        expect.objectContaining({
          page: 1,
          offset: 10,
          blog_status: [4],
        }),
      );
    });

    expect(
      screen.queryByText('Learning Today, Leading Tomorrow'),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(/Tech Innovations Transforming Healthcare/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/The Future of Renewable Energy/i),
    ).toBeInTheDocument();
  });
});
