import {
  resolveAppApiBaseUrl,
  resolveArticleApiBaseUrl,
  resolveBlogWpApiBase,
  resolveFeaturedApiBaseUrl,
  resolvePlatformBaseUrl,
  resolveSearchApiBaseUrl,
  resolveYouthPublicProfileUrl,
  YOUTH_PUBLIC_PROFILE_PATH,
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
      'https://api.example.test';
    expect(resolveAppApiBaseUrl()).toBe('https://api.example.test/api');
    expect(resolveArticleApiBaseUrl()).toBe(
      'https://api.example.test/api/v1',
    );
    expect(resolveFeaturedApiBaseUrl()).toBe('https://api.example.test/api');
  });

  it('derives youth public profile url from yuva base', () => {
    process.env.NEXT_PUBLIC_YUVA_BASE_URL = 'https://yuva.example.test';
    expect(resolveYouthPublicProfileUrl()).toBe(
      `https://yuva.example.test${YOUTH_PUBLIC_PROFILE_PATH}`,
    );
  });

  it('derives platform base from yuva when base url unset', () => {
    process.env.NEXT_PUBLIC_YUVA_BASE_URL = 'https://yuva.example.test';
    expect(resolvePlatformBaseUrl()).toBe('https://yuva.example.test');
  });

  it('derives blog wp api from NEXT_PUBLIC_WP_BLOG_API_BASE_URL host', () => {
    process.env.NEXT_PUBLIC_WP_BLOG_API_BASE_URL = 'https://ws.example.test';
    expect(resolveBlogWpApiBase()).toBe(
      'https://ws.example.test/wp-json/mybharat/v1',
    );
  });

  it('reads tenant id from env when set', () => {
    process.env.NEXT_PUBLIC_TENANT_ID = 'MYB0001';
    expect(process.env.NEXT_PUBLIC_TENANT_ID).toBe('MYB0001');
  });
});
