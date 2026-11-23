import {
  resolveFeaturedApiBaseUrl,
  resolveReelsApiBaseUrl,
  resolveStoriesApiBaseUrl,
} from '@/lib/env';

/**
 * Both Reels and Featured use NEXT_PUBLIC_STORIES_API_BASE_URL (<origin>/api);
 * the /stories/v1 route prefix is appended in code.
 */
const KEY = 'NEXT_PUBLIC_STORIES_API_BASE_URL';

describe('Stories API base URL resolution', () => {
  const original = process.env[KEY];

  beforeEach(() => {
    delete process.env[KEY];
  });

  afterAll(() => {
    if (original === undefined) delete process.env[KEY];
    else process.env[KEY] = original;
  });

  it('trims a trailing slash', () => {
    process.env[KEY] = 'https://api-beta.mybharats.in/api/';
    expect(resolveStoriesApiBaseUrl()).toBe('https://api-beta.mybharats.in/api');
  });

  it('featured: uses the base as-is', () => {
    process.env[KEY] = 'https://api-beta.mybharats.in/api/';
    expect(`${resolveFeaturedApiBaseUrl()}/stories/v1/fetch-featured`).toBe(
      'https://api-beta.mybharats.in/api/stories/v1/fetch-featured',
    );
  });

  it('reels: appends the /stories/v1 prefix', () => {
    process.env[KEY] = 'https://api-beta.mybharats.in/api/';
    expect(`${resolveReelsApiBaseUrl()}/post-reel`).toBe(
      'https://api-beta.mybharats.in/api/stories/v1/post-reel',
    );
  });

  it('is not configured when the variable is empty (no fallback)', () => {
    process.env.NEXT_PUBLIC_ARTICLE_API_BASE_URL = 'https://api.example.test';
    expect(resolveFeaturedApiBaseUrl()).toBe('');
    expect(resolveReelsApiBaseUrl()).toBe('');
  });
});