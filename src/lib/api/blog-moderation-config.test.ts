import {
  BLOG_MODERATION_STATUS,
  buildBlogWpUrl,
  isBlogWpApiConfigured,
  resolveBlogWpApiBase,
} from '@/lib/api/blog-moderation';

describe('blog-moderation WP config', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.WP_API_BASE_URL;
    delete process.env.NEXT_PUBLIC_WP_API_BASE_URL;
    delete process.env.NEXT_PUBLIC_WP_BLOG_API_BASE_URL;
    delete process.env.NEXT_PUBLIC_WORDPRESS_BASE_URL;
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('exposes moderation statuses', () => {
    expect(BLOG_MODERATION_STATUS.pending).toBe(3);
    expect(BLOG_MODERATION_STATUS.published).toBe(1);
    expect(BLOG_MODERATION_STATUS.rejected).toBe(2);
  });

  it('derives API base from NEXT_PUBLIC_WP_BLOG_API_BASE_URL host', () => {
    process.env.NEXT_PUBLIC_WP_BLOG_API_BASE_URL = 'https://ws-beta.mybharats.in';

    expect(resolveBlogWpApiBase()).toBe(
      'https://ws-beta.mybharats.in/wp-json/mybharat/v1',
    );
    expect(buildBlogWpUrl('/fetch-blog-engagement')).toBe(
      'https://ws-beta.mybharats.in/wp-json/mybharat/v1/fetch-blog-engagement',
    );
  });

  it('prefers NEXT_PUBLIC_WP_API_BASE_URL over wrong platform WORDPRESS host', () => {
    process.env.NEXT_PUBLIC_WORDPRESS_BASE_URL = 'https://beta.mybharats.in/';
    process.env.NEXT_PUBLIC_WP_API_BASE_URL =
      'https://ws-beta.mybharats.in/wp-json/mybharat/v1';

    expect(resolveBlogWpApiBase()).toBe(
      'https://ws-beta.mybharats.in/wp-json/mybharat/v1',
    );
    expect(buildBlogWpUrl('/fetch-blog-engagement')).toBe(
      'https://ws-beta.mybharats.in/wp-json/mybharat/v1/fetch-blog-engagement',
    );
  });

  it('prefers WP_API_BASE_URL at runtime', () => {
    process.env.WP_API_BASE_URL = 'https://wp-runtime.test/wp-json/mybharat/v1';
    process.env.NEXT_PUBLIC_WP_API_BASE_URL =
      'https://ws-beta.mybharats.in/wp-json/mybharat/v1';

    expect(resolveBlogWpApiBase()).toBe(
      'https://wp-runtime.test/wp-json/mybharat/v1',
    );
  });

  it('derives API base from legacy WORDPRESS host when full URL unset', () => {
    process.env.NEXT_PUBLIC_WORDPRESS_BASE_URL = 'https://ws-beta.mybharats.in/';

    expect(resolveBlogWpApiBase()).toBe(
      'https://ws-beta.mybharats.in/wp-json/mybharat/v1',
    );
  });

  it('reports configured when base URL set', () => {
    process.env.NEXT_PUBLIC_WP_API_BASE_URL =
      'https://ws-beta.mybharats.in/wp-json/mybharat/v1';
    expect(isBlogWpApiConfigured()).toBe(true);
  });

  it('throws when WP API base is not configured', () => {
    expect(isBlogWpApiConfigured()).toBe(false);
    expect(() => buildBlogWpUrl('/fetch-blog-list')).toThrow(
      /NEXT_PUBLIC_WP_BLOG_API_BASE_URL|not configured/i,
    );
  });
});
