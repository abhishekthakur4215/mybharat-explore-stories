import { createEmptyFilters } from '@/components/admin/management/management-helpers';

import {
  adminStatusesToArticleStatusParam,
  buildMyStoriesArticlesParams,
  buildMyStoriesFetchBlogPayload,
  buildMyStoriesPodcastListFilters,
} from './my-stories-list-filters';

describe('my-stories-list-filters', () => {
  it('maps published + date range for my-articles', () => {
    const filters = {
      ...createEmptyFilters('Article'),
      status: ['Published'],
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
    };

    expect(buildMyStoriesArticlesParams(filters, 2, 20)).toEqual({
      page: 2,
      offset: 20,
      article_status: 1,
      from_date: '2026-01-01',
      to_date: '2026-01-31',
    });
  });

  it('maps multiple statuses to article_status array', () => {
    expect(adminStatusesToArticleStatusParam(['Published', 'Pending'])).toEqual([
      1,
      3,
    ]);
  });

  it('does not add unpublished when only draft is selected', () => {
    expect(adminStatusesToArticleStatusParam(['Published', 'Draft'])).toEqual([
      1,
      4,
    ]);
  });

  it('omits unpublished when unchecked from published and rejected', () => {
    expect(
      adminStatusesToArticleStatusParam(['Published', 'Rejected']),
    ).toEqual([1, 2]);
  });

  it('maps draft blog filter to draft + unpublished codes', () => {
    const filters = {
      ...createEmptyFilters('Blog'),
      status: ['Draft'],
    };
    expect(buildMyStoriesFetchBlogPayload(filters, 1, 10)).toEqual({
      page: 1,
      offset: 10,
      blog_status: [4],
    });
  });

  it('maps podcast published filter with category', () => {
    const filters = {
      ...createEmptyFilters('Podcast'),
      status: ['Published'],
      category: ['Health Tech'],
    };
    expect(buildMyStoriesPodcastListFilters(filters)).toEqual({
      status: 1,
      category_name: 'Health Tech',
    });
  });
});
