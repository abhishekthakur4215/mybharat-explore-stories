import {
  resolveAppApiBaseUrl,
  resolveArticleApiBaseUrl,
  resolveBlogWpApiBase,
  resolveFeaturedApiBaseUrl,
  resolvePlatformBaseUrl,
  resolveYouthPublicProfileUrl,
} from '@/lib/env';

describe('env resolution', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.NEXT_PUBLIC_BASE_URL;
    delete process.env.NEXT_PUBLIC_API_BASE_URL;
    delete process.env.NEXT_PUBLIC_ARTICLE_API_BASE_URL;
    delete process.env.NEXT_PUBLIC_WP_BLOG_API_BASE_URL;
    delete process.env.NEXT_PUBLIC_WP_API_BASE_URL;
    delete process.env.NEXT_PUBLIC_WORDPRESS_BASE_URL;
    delete process.env.WP_API_BASE_URL;
    delete process.env.NEXT_PUBLIC_FEATURED_API_BASE_URL;
    delete process.env.NEXT_PUBLIC_YUVA_BASE_URL;
    delete process.env.NEXT_PUBLIC_TENANT_ID;
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('derives app api base from article host', () => {
    process.env.NEXT_PUBLIC_ARTICLE_API_BASE_URL =
      'https://api-beta.mybharats.in';
    expect(resolveAppApiBaseUrl()).toBe('https://api-beta.mybharats.in/api');
    expect(resolveArticleApiBaseUrl()).toBe(
      'https://api-beta.mybharats.in/api/v1',
    );
    expect(resolveFeaturedApiBaseUrl()).toBe(
      'https://api-beta.mybharats.in/api',
    );
  });

  it('uses yuva-beta youth profile link when yuva env is localhost', () => {
    process.env.NEXT_PUBLIC_YUVA_BASE_URL = 'http://localhost:3000/';
    expect(resolveYouthPublicProfileUrl()).toBe(
      'https://yuva-beta.mybharats.in/ypp/youth-public-profile',
    );
  });

  it('derives youth public profile url from remote yuva base', () => {
    process.env.NEXT_PUBLIC_YUVA_BASE_URL = 'https://yuva-beta.mybharats.in';
    expect(resolveYouthPublicProfileUrl()).toBe(
      'https://yuva-beta.mybharats.in/ypp/youth-public-profile',
    );
  });

  it('derives platform base from yuva when base url unset', () => {
    process.env.NEXT_PUBLIC_YUVA_BASE_URL = 'https://yuva-beta.mybharats.in';
    expect(resolvePlatformBaseUrl()).toBe('https://yuva-beta.mybharats.in');
  });

  it('derives blog wp api from NEXT_PUBLIC_WP_BLOG_API_BASE_URL host', () => {
    process.env.NEXT_PUBLIC_WP_BLOG_API_BASE_URL = 'https://ws-beta.mybharats.in';
    expect(resolveBlogWpApiBase()).toBe(
      'https://ws-beta.mybharats.in/wp-json/mybharat/v1',
    );
  });

  it('reads tenant id from env when set', () => {
    process.env.NEXT_PUBLIC_TENANT_ID = 'MYB0001';
    expect(process.env.NEXT_PUBLIC_TENANT_ID).toBe('MYB0001');
  });
});
