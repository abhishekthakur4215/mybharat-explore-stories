import {
  buildArticleDetailHref,
  mapArticleItemToCard,
  resolveArticleDetailId,
} from './article-to-story';
import { encodeArticleIdParam } from '@/lib/id-crypto';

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
      authorState: 'Uttar Pradesh',
      location: 'Lucknow, Uttar Pradesh',
      href: '/articles/article-uuid',
    });
    expect(card?.description).toContain('youth story');
    expect(card?.imageSrc).toBe('');
  });

  it('ignores non-image upload paths and leaves cover empty', () => {
    const card = mapArticleItemToCard({
      article_id: 27,
      title: 'No cover article',
      summary: 'Summary text',
      article_upload_path: '/uploads/documents/file.pdf',
    });

    expect(card?.imageSrc).toBe('');
  });

  it('uses a valid cover image path when present', () => {
    const card = mapArticleItemToCard({
      article_id: 27,
      title: 'Covered article',
      summary: 'Summary text',
      article_cover_image: '/blogs/blog_images/cover.webp',
    });

    expect(card?.imageSrc).toMatch(/\/blogs\/blog_images\/cover\.webp$/);
  });

  it('limits journey article descriptions to 100 words when requested', () => {
    const summary = Array.from({ length: 102 }, (_, index) => `word${index}`).join(' ');
    const card = mapArticleItemToCard(
      {
        article_id: 28,
        title: 'Long article',
        summary,
      },
      { descriptionMaxWords: 100 },
    );

    expect(card?.description.split(/\s+/)).toHaveLength(100);
    expect(card?.description).toMatch(/…$/);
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
      href: `/articles/${encodeArticleIdParam(42)}`,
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
    expect(buildArticleDetailHref(42)).toBe(
      `/articles/${encodeArticleIdParam(42)}`,
    );
    expect(buildArticleDetailHref('abc')).toBe('/articles/abc');
    expect(buildArticleDetailHref('undefined')).toBe('#');
  });
});
