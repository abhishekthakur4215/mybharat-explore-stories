import type { AdminStoryRow } from '@/data/admin-stories';
import { getBlogEngagementBatchBrowser } from '@/lib/api/blog-engagement-client';

import { enrichAdminStoryRowsWithEngagement } from './admin-row-engagement';

jest.mock('@/lib/api/blog-engagement-client', () => ({
  getBlogEngagementBrowser: jest.fn(),
  getBlogEngagementBatchBrowser: jest.fn(),
}));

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
  type: 'Blog',
  category: 'Youth',
  createdBy: 'Author',
  dateCreated: '14/08/2026',
  status: 'Published',
  views: '—',
  likes: '—',
};

describe('enrichAdminStoryRowsWithEngagement', () => {
  beforeEach(() => {
    mockGetBlogEngagementBatchBrowser.mockReset();
  });

  it('keeps article engagement from my-articles payload', async () => {
    const [enriched] = await enrichAdminStoryRowsWithEngagement([articleRow]);

    expect(mockGetBlogEngagementBatchBrowser).not.toHaveBeenCalled();
    expect(enriched).toMatchObject({ views: '—', likes: '—' });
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

  it('keeps placeholders for articles without engagement', async () => {
    const [enriched] = await enrichAdminStoryRowsWithEngagement([articleRow]);

    expect(mockGetBlogEngagementBatchBrowser).not.toHaveBeenCalled();
    expect(enriched).toMatchObject({ views: '—', likes: '—' });
  });
});
