import {
  BETA_PLATFORM_HOME,
  buildAppApiUrl,
  buildCdnAssetUrl,
  buildPlatformUrl,
  getPlatformHomeUrl,
  isLocalhostUrl,
  PROD_PLATFORM_HOME,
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
    expect(
      buildPlatformUrl('/yuva_register', 'https://yuva-beta.mybharats.in'),
    ).toBe('https://yuva-beta.mybharats.in/yuva_register');
    expect(
      buildPlatformUrl('/yuva_register', 'http://localhost:3000'),
    ).toBe('http://localhost:3000/yuva_register');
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

  it('detects localhost platform URLs', () => {
    expect(isLocalhostUrl('http://localhost:3000')).toBe(true);
    expect(isLocalhostUrl('http://127.0.0.1:3000')).toBe(true);
    expect(isLocalhostUrl('https://yuva-beta.mybharats.in')).toBe(false);
    expect(isLocalhostUrl('')).toBe(true);
  });

  it('resolves platform home from hostname', () => {
    expect(getPlatformHomeUrl('yuva-beta.mybharats.in')).toBe(
      BETA_PLATFORM_HOME,
    );
    expect(getPlatformHomeUrl('mybharat.gov.in')).toBe(PROD_PLATFORM_HOME);
    expect(getPlatformHomeUrl('www.mybharat.gov.in')).toBe(PROD_PLATFORM_HOME);
    expect(getPlatformHomeUrl('localhost')).toMatch(/localhost|127\.0\.0\.1/);
  });
});
