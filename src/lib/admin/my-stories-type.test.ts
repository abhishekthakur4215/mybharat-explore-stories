import { MY_STORIES_TYPE_STORAGE_KEY } from '@/constants/constants';

import {
  adminContentTypeToQueryParam,
  buildMyStoriesManagementHref,
  queryParamToAdminContentType,
  readCachedMyStoriesTypeParam,
  resolveMyStoriesContentType,
  resolveMyStoriesTypeParam,
  writeCachedMyStoriesTypeParam,
} from '@/lib/admin/my-stories-type';

describe('my-stories-type', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('maps labels and query params both ways', () => {
    expect(adminContentTypeToQueryParam('Article')).toBe('article');
    expect(adminContentTypeToQueryParam('Written Story')).toBe('written');
    expect(adminContentTypeToQueryParam('Podcast')).toBe('podcast');
    expect(queryParamToAdminContentType('article')).toBe('Article');
    expect(queryParamToAdminContentType('written')).toBe('Written Story');
    expect(queryParamToAdminContentType(null)).toBe('Written Story');
  });

  it('resolves type from URL then session cache then default', () => {
    writeCachedMyStoriesTypeParam('article');
    expect(resolveMyStoriesTypeParam(null)).toBe('article');
    expect(resolveMyStoriesContentType(null)).toBe('Article');
    expect(resolveMyStoriesTypeParam('podcast')).toBe('podcast');
  });

  it('reads and writes session tab cache', () => {
    writeCachedMyStoriesTypeParam('article');
    expect(readCachedMyStoriesTypeParam()).toBe('article');
    expect(sessionStorage.getItem(MY_STORIES_TYPE_STORAGE_KEY)).toBe('article');
  });

  it('builds management href with known type and cache fallback', () => {
    expect(buildMyStoriesManagementHref('article')).toBe(
      '/my-stories?type=article',
    );
    writeCachedMyStoriesTypeParam('podcast');
    expect(buildMyStoriesManagementHref(null)).toBe('/my-stories?type=podcast');
    sessionStorage.clear();
    expect(buildMyStoriesManagementHref(null)).toBe('/my-stories');
    expect(buildMyStoriesManagementHref('nope')).toBe('/my-stories');
  });
});
