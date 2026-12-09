import { MY_STORIES_TYPE_STORAGE_KEY } from '@/constants/constants';

import {
  adminContentTypeToQueryParam,
  appendMyStoriesTypeToHref,
  buildMyStoriesManagementHref,
  myStoriesHrefForContentTypeLabel,
  queryParamToAdminContentType,
  readCachedMyStoriesTypeParam,
  resolveMyStoriesContentType,
  resolveMyStoriesHrefForWrittenForm,
  resolveMyStoriesTypeParam,
  writeCachedMyStoriesTypeParam,
} from './my-stories-type';

describe('my-stories-type', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('maps labels and query params both ways', () => {
    expect(adminContentTypeToQueryParam('Article')).toBe('article');
    expect(adminContentTypeToQueryParam('Blog')).toBe('written');
    expect(adminContentTypeToQueryParam('Written Story')).toBe('written');
    expect(adminContentTypeToQueryParam('Podcast')).toBe('podcast');
    expect(adminContentTypeToQueryParam('Media')).toBe('media');
    expect(adminContentTypeToQueryParam('Image Gallery')).toBe('image-gallery');
    expect(adminContentTypeToQueryParam('Video')).toBe('video');
    expect(queryParamToAdminContentType('article')).toBe('Article');
    expect(queryParamToAdminContentType('written')).toBe('Blog');
    expect(queryParamToAdminContentType('media')).toBe('Media');
    expect(queryParamToAdminContentType('image-gallery')).toBe('Image Gallery');
    expect(queryParamToAdminContentType('video')).toBe('Video');
    expect(queryParamToAdminContentType(null)).toBe('Blog');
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

  it('appends type to edit hrefs', () => {
    expect(
      appendMyStoriesTypeToHref('/create-written-story?id=abc', 'article'),
    ).toBe('/create-written-story?id=abc&type=article');
  });

  it('maps content type labels to filtered management hrefs', () => {
    expect(myStoriesHrefForContentTypeLabel('Podcast')).toBe(
      '/my-stories?type=podcast',
    );
  });

  it('resolves written-form back links from url, edit target, or story type', () => {
    expect(
      resolveMyStoriesHrefForWrittenForm({ typeFromUrl: 'written' }),
    ).toBe('/my-stories?type=written');
    expect(
      resolveMyStoriesHrefForWrittenForm({ editTargetKind: 'article' }),
    ).toBe('/my-stories?type=article');
    expect(
      resolveMyStoriesHrefForWrittenForm({
        storyTypeLabel: 'Blog',
      }),
    ).toBe('/my-stories?type=written');
    expect(
      resolveMyStoriesHrefForWrittenForm({
        storyTypeLabel: 'Article',
      }),
    ).toBe('/my-stories?type=article');
  });
});
