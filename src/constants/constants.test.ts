import {
  buildAppApiUrl,
  buildCdnAssetUrl,
  buildPlatformUrl,
  publicAssetCssUrl,
  successStoriesHomeUrl,
  withAppBasePath,
} from './constants';

describe('constants helpers', () => {
  it('builds platform and app API URLs with normalized paths', () => {
    expect(buildPlatformUrl()).toContain('/');
    expect(buildPlatformUrl('login')).toContain('/login');
    expect(buildPlatformUrl('/login')).toContain('/login');
    expect(buildAppApiUrl('v1/test')).toContain('/v1/test');
    expect(buildAppApiUrl('/v1/test')).toContain('/v1/test');
  });

  it('builds CDN asset URLs for absolute, /mybharat/, relative, and empty paths', () => {
    expect(buildCdnAssetUrl('')).toBe('');
    expect(buildCdnAssetUrl('https://other.test/a.png')).toBe(
      'https://other.test/a.png',
    );
    expect(buildCdnAssetUrl('http://other.test/a.png')).toBe(
      'http://other.test/a.png',
    );
    expect(buildCdnAssetUrl('/mybharat/assets/logo.svg')).toContain(
      '/mybharat/assets/logo.svg',
    );
    expect(buildCdnAssetUrl('images/banner.jpg')).toContain(
      '/images/banner.jpg',
    );
  });

  it('prefixes paths with appBasePath safely', () => {
    expect(successStoriesHomeUrl()).toBe('/success-stories');
    expect(withAppBasePath('')).toBe('');
    expect(withAppBasePath('https://cdn.test/a.png')).toBe(
      'https://cdn.test/a.png',
    );
    expect(withAppBasePath('http://cdn.test/a.png')).toBe(
      'http://cdn.test/a.png',
    );
    expect(withAppBasePath('data:image/png;base64,abc')).toBe(
      'data:image/png;base64,abc',
    );
    expect(withAppBasePath('blob:http://localhost/1')).toBe(
      'blob:http://localhost/1',
    );
    expect(withAppBasePath('/success-stories')).toBe('/success-stories');
    expect(withAppBasePath('/success-stories/img/a.png')).toBe(
      '/success-stories/img/a.png',
    );
    expect(withAppBasePath('img/a.png')).toBe('/success-stories/img/a.png');
    expect(publicAssetCssUrl('/img/a.png')).toBe(
      "url('/success-stories/img/a.png')",
    );
  });
});
