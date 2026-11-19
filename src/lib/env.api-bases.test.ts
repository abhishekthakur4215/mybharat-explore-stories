import { resolveFeaturedApiBaseUrl, resolveReelsApiBaseUrl } from '@/lib/env';

/**
 * URL contract for the Success Stories Fastify service (route prefix `/api/stories/v1`):
 * - Reels: NEXT_PUBLIC_REELS_API_BASE_URL already includes the full prefix.
 * - Featured: the base is `<origin>/api`; the client appends `/stories/v1/<endpoint>`.
 * Hosts below are placeholders, not real deployments.
 */
const FEATURED_V1 = '/stories/v1'; // mirrors FEATURED_V1 in src/lib/api/featured.ts
const KEYS = [
  'NEXT_PUBLIC_REELS_API_BASE_URL',
  'NEXT_PUBLIC_FEATURED_API_BASE_URL',
  'NEXT_PUBLIC_ARTICLE_API_BASE_URL',
  'NEXT_PUBLIC_API_BASE_URL',
] as const;

describe('Fastify API base URL resolution', () => {
  const original = { ...process.env };

  beforeEach(() => {
    for (const key of KEYS) delete process.env[key];
  });

  afterAll(() => {
    for (const key of KEYS) {
      if (original[key] === undefined) delete process.env[key];
      else process.env[key] = original[key];
    }
  });

  it('reels: uses the configured base as-is and trims a trailing slash', () => {
    process.env.NEXT_PUBLIC_REELS_API_BASE_URL = 'https://api.example.test/api/stories/v1/';
    expect(`${resolveReelsApiBaseUrl()}/post-reel`).toBe(
      'https://api.example.test/api/stories/v1/post-reel',
    );
  });

  it('reels: is not configured when the variable is empty (no fallback host)', () => {
    process.env.NEXT_PUBLIC_ARTICLE_API_BASE_URL = 'https://api.example.test';
    expect(resolveReelsApiBaseUrl()).toBe('');
  });

  it('featured: an explicit base is `<origin>/api` and the client adds /stories/v1', () => {
    process.env.NEXT_PUBLIC_FEATURED_API_BASE_URL = 'https://stories.example.test/api/';
    process.env.NEXT_PUBLIC_ARTICLE_API_BASE_URL = 'https://other.example.test';
    expect(`${resolveFeaturedApiBaseUrl()}${FEATURED_V1}/fetch-featured`).toBe(
      'https://stories.example.test/api/stories/v1/fetch-featured',
    );
  });

  it('featured: falls back to the articles origin plus /api when no explicit base is set', () => {
    process.env.NEXT_PUBLIC_ARTICLE_API_BASE_URL = 'https://api.example.test';
    expect(resolveFeaturedApiBaseUrl()).toBe('https://api.example.test/api');
    process.env.NEXT_PUBLIC_ARTICLE_API_BASE_URL = 'https://api.example.test/api/v1';
    expect(resolveFeaturedApiBaseUrl()).toBe('https://api.example.test/api');
  });

  it('featured: is not configured when nothing is set', () => {
    expect(resolveFeaturedApiBaseUrl()).toBe('');
  });
});
