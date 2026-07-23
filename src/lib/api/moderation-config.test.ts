import { buildModerationReviewHref } from '@/lib/api/moderation-config';

describe('buildModerationReviewHref', () => {
  it('encodes content type and id', () => {
    expect(buildModerationReviewHref('written', '101')).toBe(
      '/review-submission/written/101',
    );
    expect(buildModerationReviewHref('a/b', 'x y')).toContain(
      encodeURIComponent('a/b'),
    );
  });
});
