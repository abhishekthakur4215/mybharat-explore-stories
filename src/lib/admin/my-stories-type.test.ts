import {
  adminContentTypeToQueryParam,
  buildMyStoriesManagementHref,
  queryParamToAdminContentType,
} from '@/lib/admin/my-stories-type';

describe('my-stories-type', () => {
  it('maps labels and query params both ways', () => {
    expect(adminContentTypeToQueryParam('Article')).toBe('article');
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
});
