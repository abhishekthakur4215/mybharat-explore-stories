import {
  buildAppApiUrl,
  buildCdnAssetUrl,
  buildPlatformUrl,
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
});
