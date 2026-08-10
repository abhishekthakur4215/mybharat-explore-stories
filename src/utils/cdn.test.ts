import { getCdnAssetUrl } from './cdn';

describe('getCdnAssetUrl utility', () => {
  const originalEnv = process.env.NEXT_PUBLIC_CDN_BASE_URL;

  afterEach(() => {
    process.env.NEXT_PUBLIC_CDN_BASE_URL = originalEnv;
  });

  it('constructs correct CDN URL using process.env.NEXT_PUBLIC_CDN_BASE_URL without double slashes', () => {
    const baseUrl = (process.env.NEXT_PUBLIC_CDN_BASE_URL || '').replace(
      /\/+$/,
      '',
    );

    expect(getCdnAssetUrl('podcasts/micicon.svg')).toBe(
      `${baseUrl}/podcasts/micicon.svg`,
    );
    expect(getCdnAssetUrl('hero/arrow-up-right.svg')).toBe(
      `${baseUrl}/hero/arrow-up-right.svg`,
    );
    expect(getCdnAssetUrl('hero/collage-1.jpg')).toBe(
      `${baseUrl}/hero/collage-1.jpg`,
    );
    expect(getCdnAssetUrl('hero/collage-2.jpg')).toBe(
      `${baseUrl}/hero/collage-2.jpg`,
    );
    expect(getCdnAssetUrl('hero/collage-3.jpg')).toBe(
      `${baseUrl}/hero/collage-3.jpg`,
    );
    expect(getCdnAssetUrl('hero/collage-4.jpg')).toBe(
      `${baseUrl}/hero/collage-4.jpg`,
    );
    expect(getCdnAssetUrl('hero/collage-5.jpg')).toBe(
      `${baseUrl}/hero/collage-5.jpg`,
    );
    expect(getCdnAssetUrl('journeys/storiesicon.svg')).toBe(
      `${baseUrl}/journeys/storiesicon.svg`,
    );
    expect(getCdnAssetUrl('journeys/listenicon.svg')).toBe(
      `${baseUrl}/journeys/listenicon.svg`,
    );
    expect(getCdnAssetUrl('common/pendingicon.svg')).toBe(
      `${baseUrl}/common/pendingicon.svg`,
    );
    expect(getCdnAssetUrl('common/approvedicon.svg')).toBe(
      `${baseUrl}/common/approvedicon.svg`,
    );
    expect(getCdnAssetUrl('common/featuredicon.svg')).toBe(
      `${baseUrl}/common/featuredicon.svg`,
    );
    expect(getCdnAssetUrl('common/view-icon.svg')).toBe(
      `${baseUrl}/common/view-icon.svg`,
    );
    expect(getCdnAssetUrl('common/closeicon.svg')).toBe(
      `${baseUrl}/common/closeicon.svg`,
    );
  });

  it('handles relative paths with leading slashes gracefully', () => {
    const baseUrl = (process.env.NEXT_PUBLIC_CDN_BASE_URL || '').replace(
      /\/+$/,
      '',
    );
    expect(getCdnAssetUrl('/podcasts/micicon.svg')).toBe(
      `${baseUrl}/podcasts/micicon.svg`,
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
