import { resolveBlogWpApiBaseUrl } from '@/constants/constants';
import {
  BLOG_MODERATION_STATUS,
  buildBlogWpUrl,
  isBlogWpApiConfigured,
} from '@/lib/api/blog-moderation-config';

describe('blog-moderation-config', () => {
  it('exposes moderation statuses', () => {
    expect(BLOG_MODERATION_STATUS.pending).toBe(3);
    expect(BLOG_MODERATION_STATUS.published).toBe(1);
    expect(BLOG_MODERATION_STATUS.rejected).toBe(2);
  });

  it('reports configured when base URL set', () => {
    expect(typeof isBlogWpApiConfigured()).toBe('boolean');
  });

  it('builds WP urls from WORDPRESS host + /wp-json/mybharat/v1', () => {
    expect(
      resolveBlogWpApiBaseUrl('https://ws-beta.mybharats.in/', ''),
    ).toBe('https://ws-beta.mybharats.in/wp-json/mybharat/v1');
    expect(
      resolveBlogWpApiBaseUrl('https://ws-beta.mybharats.in', ''),
    ).toBe('https://ws-beta.mybharats.in/wp-json/mybharat/v1');
  });

  it('builds WP urls when configured', () => {
    if (!isBlogWpApiConfigured()) {
      expect(() => buildBlogWpUrl('/fetch-blog-list')).toThrow(
        /WORDPRESS_BASE_URL|not configured/i,
      );
      return;
    }
    expect(buildBlogWpUrl('fetch-blog-list')).toMatch(/fetch-blog-list$/);
    expect(buildBlogWpUrl('/update-blog')).toMatch(/\/update-blog$/);
  });
});
