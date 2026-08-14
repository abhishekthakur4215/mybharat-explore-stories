import type { AdminStoryRow } from '@/data/admin-stories';
import { getArticleEngagementBrowser } from '@/lib/api/articles-engagement-browser';
import { getBlogEngagementBatchBrowser } from '@/lib/api/blog-engagement-browser';

import { enrichAdminStoryRowsWithEngagement } from './admin-row-engagement';

jest.mock('@/lib/api/articles-engagement-browser', () => ({
  getArticleEngagementBrowser: jest.fn(),
}));

jest.mock('@/lib/api/blog-engagement-browser', () => ({
  getBlogEngagementBrowser: jest.fn(),
  getBlogEngagementBatchBrowser: jest.fn(),
}));

const mockGetArticleEngagementBrowser =
  getArticleEngagementBrowser as jest.MockedFunction<
    typeof getArticleEngagementBrowser
  >;
const mockGetBlogEngagementBatchBrowser =
  getBlogEngagementBatchBrowser as jest.MockedFunction<
    typeof getBlogEngagementBatchBrowser
  >;

const articleRow: AdminStoryRow = {
  id: 'article-uuid',
  articleId: 27,
  title: 'Demo Article',
  type: 'Article',
  category: 'Youth',
  createdBy: 'Author',
  dateCreated: '14/08/2026',
  status: 'Published',
  views: '—',
  likes: '—',
};

const blogRow: AdminStoryRow = {
  id: 'written-101',
  blogId: 101,
  title: 'Demo Blog',
  type: 'Written Story',
  category: 'Youth',
  createdBy: 'Author',
  dateCreated: '14/08/2026',
  status: 'Published',
  views: '—',
  likes: '—',
};

describe('enrichAdminStoryRowsWithEngagement', () => {
  beforeEach(() => {
    mockGetArticleEngagementBrowser.mockReset();
    mockGetBlogEngagementBatchBrowser.mockReset();
  });

  it('fetches article engagement counts for article rows', async () => {
    mockGetArticleEngagementBrowser.mockResolvedValue({
      article_id: 27,
      view_count: 8,
      like_count: 2,
      liked_by_me: true,
    });

    const [enriched] = await enrichAdminStoryRowsWithEngagement([articleRow]);

    expect(mockGetArticleEngagementBrowser).toHaveBeenCalledWith(27);
    expect(enriched).toMatchObject({ views: '8', likes: '2' });
  });

  it('batch-fetches blog engagement counts for written story rows', async () => {
    mockGetBlogEngagementBatchBrowser.mockResolvedValue(
      new Map([
        [
          101,
          {
            blog_id: 101,
            view_count: 12,
            like_count: 4,
            liked_by_me: false,
          },
        ],
      ]),
    );

    const [enriched] = await enrichAdminStoryRowsWithEngagement([blogRow]);

    expect(mockGetBlogEngagementBatchBrowser).toHaveBeenCalledWith([101]);
    expect(enriched).toMatchObject({ views: '12', likes: '4' });
  });

  it('keeps placeholders when engagement fetch fails', async () => {
    mockGetArticleEngagementBrowser.mockRejectedValue(new Error('network'));

    const [enriched] = await enrichAdminStoryRowsWithEngagement([articleRow]);

    expect(enriched).toMatchObject({ views: '—', likes: '—' });
  });
});
