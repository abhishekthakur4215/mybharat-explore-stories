import { COMMON_CDN_BASE_URL } from '@/constants/constants';

import { getCdnAssetUrl } from './cdn';

describe('getCdnAssetUrl utility', () => {
  it('constructs correct CDN URL using COMMON_CDN_BASE_URL from environment', () => {
    const baseUrl = COMMON_CDN_BASE_URL.replace(/\/+$/, '');
    const middlePart = 'mybharat/assets/img/success-stories_images';

    expect(getCdnAssetUrl('hero/arrow-up-right.svg')).toBe(
      `${baseUrl}/${middlePart}/hero/arrow-up-right.svg`,
    );
    expect(getCdnAssetUrl('podcasts/micicon.svg')).toBe(
      `${baseUrl}/${middlePart}/podcasts/micicon.svg`,
    );
    expect(getCdnAssetUrl('common/view-icon.svg')).toBe(
      `${baseUrl}/${middlePart}/common/view-icon.svg`,
    );
    expect(getCdnAssetUrl('/images/common/view-icon.svg')).toBe(
      `${baseUrl}/${middlePart}/common/view-icon.svg`,
    );
    expect(getCdnAssetUrl('/images/featured/story-1.jpg')).toBe(
      `${baseUrl}/${middlePart}/featured/story-1.jpg`,
    );
    expect(getCdnAssetUrl('hero/collage-1.jpg')).toBe(
      `${baseUrl}/${middlePart}/hero/collage-1.jpg`,
    );
  });

  it('handles relative paths with leading slashes gracefully', () => {
    const baseUrl = COMMON_CDN_BASE_URL.replace(/\/+$/, '');
    const middlePart = 'mybharat/assets/img/success-stories_images';

    expect(getCdnAssetUrl('/hero/arrow-up-right.svg')).toBe(
      `${baseUrl}/${middlePart}/hero/arrow-up-right.svg`,
    );
  });

  it('returns absolute http/https URLs unchanged', () => {
    expect(getCdnAssetUrl('https://example.com/img.jpg')).toBe(
      'https://example.com/img.jpg',
    );
  });

  it('returns empty string when relativePath is empty', () => {
    expect(getCdnAssetUrl('')).toBe('');
  });
});
