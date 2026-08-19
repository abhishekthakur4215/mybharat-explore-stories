import {
  adminContentTypeToQueryParam,
  appendMyStoriesTypeToHref,
  buildMyStoriesManagementHref,
  myStoriesHrefForContentTypeLabel,
  queryParamToAdminContentType,
  resolveMyStoriesHrefForWrittenForm,
} from './my-stories-type';

describe('my-stories-type', () => {
  it('maps labels and query params both ways', () => {
    expect(adminContentTypeToQueryParam('Article')).toBe('article');
    expect(adminContentTypeToQueryParam('Blog')).toBe('written');
    expect(adminContentTypeToQueryParam('Written Story')).toBe('written');
    expect(adminContentTypeToQueryParam('Podcast')).toBe('podcast');
    expect(queryParamToAdminContentType('article')).toBe('Article');
    expect(queryParamToAdminContentType('written')).toBe('Written Story');
    expect(queryParamToAdminContentType(null)).toBe('Written Story');
  });

  it('builds management href with known type', () => {
    expect(buildMyStoriesManagementHref('article')).toBe(
      '/my-stories?type=article',
    );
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
