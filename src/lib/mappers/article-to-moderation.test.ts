import {
  mapArticleToModerationRow,
  mapArticlesToModerationRows,
} from './article-to-moderation';

describe('article-to-moderation mapper', () => {
  it('maps a pending article to a moderation row', () => {
    const row = mapArticleToModerationRow({
      id: 'art-1',
      title: 'Community Leadership',
      article_status: 3,
      authorName: 'Aishwarya',
      author_state: 'DELHI',
      author_district: 'New Delhi',
      createdAt: '2026-07-24T08:00:00.000Z',
    });

    expect(row).toMatchObject({
      id: 'article-art-1',
      sourceId: 'art-1',
      title: 'Community Leadership',
      contentType: 'article',
      typeLabel: 'Article',
      submittedBy: 'Aishwarya',
      userType: 'Youth',
      state: 'DELHI',
      district: 'New Delhi',
      queue: 'pending',
      reviewHref: '/review-submission/article/art-1',
    });
  });

  it('maps published status to approved queue', () => {
    const row = mapArticleToModerationRow({
      id: 42,
      title: 'Published Piece',
      status: 'published',
      author_name: 'Rahul',
    });

    expect(row?.queue).toBe('approved');
    expect(row?.published).toBe(true);
  });

  it('skips items without a title', () => {
    expect(
      mapArticlesToModerationRows([{ id: 'x', title: '' }]),
    ).toEqual([]);
  });
});
