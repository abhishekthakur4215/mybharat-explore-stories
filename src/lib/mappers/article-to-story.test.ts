import {
  buildArticleDetailHref,
  mapArticleItemToCard,
  resolveArticleDetailId,
} from './article-to-story';

describe('article-to-story mapper', () => {
  it('maps a published article to a featured story card', () => {
    const card = mapArticleItemToCard({
      id: 'article-uuid',
      article_id: 27,
      title: 'Defence Minister Rajnath Singh',
      summary: 'A youth story about leadership and service.',
      category_name: 'Youth Stories',
      authorName: 'Aishwarya singh',
      publishedAt: '2026-07-22T10:00:00.000Z',
      author_state: 'UTTAR PRADESH',
      author_district: 'LUCKNOW',
    });

    expect(card).toMatchObject({
      id: 'article-article-uuid',
      tag: 'Youth Stories',
      title: 'Defence Minister Rajnath Singh',
      author: 'Aishwarya singh',
      location: 'LUCKNOW',
      href: '/articles/article-uuid',
    });
    expect(card?.description).toContain('youth story');
    expect(card?.imageSrc).toBeTruthy();
  });

  it('falls back to article_id when id is missing (real DB list shape)', () => {
    const card = mapArticleItemToCard({
      article_id: 42,
      article_title: 'Defence Minister Rajnath Singh',
      article_summary: 'Short summary from DB.',
      category_name: 'Leadership',
      author_name: 'Aishwarya singh',
      posted_date: '2026-07-22',
    });

    expect(resolveArticleDetailId({ article_id: 42 })).toBe('42');
    expect(card).toMatchObject({
      id: 'article-42',
      href: '/articles/42',
      title: 'Defence Minister Rajnath Singh',
      tag: 'Leadership',
    });
  });

  it('returns null when title or detail id is missing', () => {
    expect(mapArticleItemToCard({ id: 'x', title: '' })).toBeNull();
    expect(
      mapArticleItemToCard({ title: 'No id fields at all' }),
    ).toBeNull();
  });

  it('builds article detail href and rejects undefined ids', () => {
    expect(buildArticleDetailHref('abc')).toBe('/articles/abc');
    expect(buildArticleDetailHref('undefined')).toBe('#');
  });
});
