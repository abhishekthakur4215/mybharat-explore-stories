import { encodeArticleIdParam, encodeBlogIdParam } from '@/lib/id-crypto';

import { buildModerationReviewHref } from '@/lib/api/moderation-config';

describe('buildModerationReviewHref', () => {
  it('encodes numeric written and article ids', () => {
    expect(buildModerationReviewHref('written', '101')).toBe(
      `/review-submission/written/${encodeBlogIdParam(101)}`,
    );
    expect(buildModerationReviewHref('article', '42')).toBe(
      `/review-submission/article/${encodeArticleIdParam(42)}`,
    );
  });

  it('keeps non-numeric article ids as-is', () => {
    expect(buildModerationReviewHref('article', 'article-uuid')).toBe(
      '/review-submission/article/article-uuid',
    );
  });

  it('encodes content type and id segments with special characters', () => {
    expect(buildModerationReviewHref('a/b', 'x y')).toContain(
      encodeURIComponent('a/b'),
    );
  });
});
