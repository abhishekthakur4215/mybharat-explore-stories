import {
  ARTICLES_DEFAULT_PAGE_SIZE,
  ARTICLES_MAX_PAGE_SIZE,
  buildArticlesUrl,
  clampArticlesPageSize,
  isArticlesApiConfigured,
} from '@/lib/api/articles-config';

describe('articles-config', () => {
  it('reports API configured in test env', () => {
    expect(isArticlesApiConfigured()).toBe(true);
  });

  it('builds article URLs with normalized paths', () => {
    expect(buildArticlesUrl('/articles')).toMatch(/\/articles$/);
    expect(buildArticlesUrl('articles')).toMatch(/\/articles$/);
  });

  it('clamps page size to API limits', () => {
    expect(clampArticlesPageSize()).toBe(ARTICLES_DEFAULT_PAGE_SIZE);
    expect(clampArticlesPageSize(Number.NaN)).toBe(ARTICLES_DEFAULT_PAGE_SIZE);
    expect(clampArticlesPageSize(0)).toBe(1);
    expect(clampArticlesPageSize(500)).toBe(ARTICLES_MAX_PAGE_SIZE);
    expect(clampArticlesPageSize(25)).toBe(25);
  });
});
