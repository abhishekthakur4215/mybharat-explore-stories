import {
  buildAppApiUrl,
  buildCdnAssetUrl,
  buildPlatformUrl,
  successStoriesHomeUrl,
  SUCCESS_STORIES_HOME_HREF,
  withAppBasePath,
} from '@/constants/constants';

describe('constants helpers', () => {
  it('builds CDN asset urls', () => {
    expect(buildCdnAssetUrl('https://x.test/a.png')).toBe('https://x.test/a.png');
    expect(buildCdnAssetUrl('/logo.png')).toMatch(/\/logo\.png$/);
    expect(buildCdnAssetUrl('')).toBe('');
  });

  it('builds platform and app API urls', () => {
    expect(buildPlatformUrl('/mega_events')).toMatch(/mega_events/);
    expect(buildAppApiUrl('/public-profile/v1/getYouthProfile')).toMatch(
      /getYouthProfile/,
    );
  });

  it('prefixes public paths with app basePath', () => {
    expect(withAppBasePath('/images/hero/herobg.png')).toMatch(
      /\/images\/hero\/herobg\.png$/,
    );
    expect(withAppBasePath('https://cdn.example/a.png')).toBe(
      'https://cdn.example/a.png',
    );
    expect(withAppBasePath('')).toBe('');
  });

  it('exposes Success Stories landing hrefs', () => {
    expect(SUCCESS_STORIES_HOME_HREF).toBe('/');
    expect(successStoriesHomeUrl()).toMatch(/success-stories|^\/$/);
  });
});
