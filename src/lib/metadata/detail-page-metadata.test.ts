import { encodeArticleIdParam, encodeBlogIdParam } from '@/lib/id-crypto';

import {
  buildArticleDetailCanonicalUrl,
  buildStoryDetailCanonicalUrl,
} from './detail-page-metadata';

describe('detail-page-metadata', () => {
  it('builds encoded story canonical URL', () => {
    const canonical = buildStoryDetailCanonicalUrl('504', 504);
    expect(canonical).toContain(`/stories/${encodeBlogIdParam(504)}`);
    expect(canonical).not.toContain('/stories/504');
  });

  it('keeps static story slug in canonical URL', () => {
    expect(buildStoryDetailCanonicalUrl('creating-impact')).toContain(
      '/stories/creating-impact',
    );
  });

  it('builds encoded article canonical URL', () => {
    expect(buildArticleDetailCanonicalUrl(42)).toContain(
      `/articles/${encodeArticleIdParam(42)}`,
    );
  });
});
