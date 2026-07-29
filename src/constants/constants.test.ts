import {
  buildAppApiUrl,
  buildCdnAssetUrl,
  buildPlatformUrl,
  PLATFORM_HOME_URL,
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

  it('builds platform urls from NEXT_PUBLIC_BASE_URL', () => {
    expect(buildPlatformUrl('/mega_events')).toMatch(/mega_events/);
    expect(buildPlatformUrl('/yuva_register')).toMatch(/yuva_register/);
    expect(PLATFORM_HOME_URL).toBeTruthy();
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
