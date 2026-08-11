import { encodeArticleIdParam } from '@/lib/id-crypto';
import {
  mapArticleToModerationRow,
  mapArticlesToModerationRows,
  resolveArticleDetailId,
  resolveArticleFeaturedId,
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
      state: 'Delhi',
      district: 'New Delhi',
      queue: 'pending',
      reviewHref: '/review-submission/article/art-1',
    });
  });

  it('uses article_id for row identity and featured content_id', () => {
    const row = mapArticleToModerationRow({
      id: 'article-uuid',
      article_id: 27,
      author_state_id: 8,
      author_district_id: 193,
      title: 'Backend Test',
      article_status: 1,
      authorName: 'Test User',
    }, undefined, {
      states: [{ id: 8, name: 'DELHI', lgdcode: 1 }],
      districts: [{ id: 193, name: 'CENTRAL DELHI', state_id: 8, lgdcode: 2 }],
    });

    expect(row).toMatchObject({
      id: 'article-27',
      sourceId: '27',
      state: 'Delhi',
      district: 'Central Delhi',
      reviewHref: '/review-submission/article/article-uuid',
    });
    expect(resolveArticleFeaturedId({ id: 'article-uuid', article_id: 27, title: 'x' })).toBe(27);
  });

  it('falls back to article_id for reviewHref when id is missing', () => {
    const row = mapArticleToModerationRow({
      article_id: 42,
      article_title: 'Defence Minister Rajnath Singh',
      article_status: 1,
      author_name: 'Aishwarya singh',
    });

    expect(resolveArticleDetailId({ article_id: 42 })).toBe('42');
    expect(row).toMatchObject({
      id: 'article-42',
      sourceId: '42',
      reviewHref: `/review-submission/article/${encodeArticleIdParam(42)}`,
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
    expect(row?.statusDisplay).toBe('Approved');
  });

  it('keeps draft statusDisplay even without queue override', () => {
    const row = mapArticleToModerationRow({
      article_id: 13,
      article_title: 'Defence Minister Rajnath Singh',
      article_status: 4,
      author_name: 'Aishwarya singh',
    });

    expect(row?.statusDisplay).toBe('Draft');
    expect(row?.published).toBe(false);
  });

  it('skips items without a title', () => {
    expect(
      mapArticlesToModerationRows([{ id: 'x', title: '' }]),
    ).toEqual([]);
  });
});
