import {
  buildPodcastDetailHref,
  buildPodcastMediaUrl,
  buildPodcastRestUrl,
  getPodcastApiHostname,
  getPodcastCdnHostname,
  isPodcastApiConfigured,
  resolvePodcastApiBase,
} from '@/lib/api/podcast-config';

describe('podcast-config helpers', () => {
  it('reports API configured in test env', () => {
    expect(isPodcastApiConfigured()).toBe(true);
    expect(getPodcastCdnHostname().length).toBeGreaterThan(0);
    expect(getPodcastApiHostname()).toBeTruthy();
    expect(resolvePodcastApiBase()).toContain('podcast-api.test');
  });

  it('builds media, detail, and REST urls', () => {
    expect(buildPodcastMediaUrl('https://cdn/x.jpg')).toBe('https://cdn/x.jpg');
    expect(buildPodcastMediaUrl('')).toMatch(/podcast-1\.jpg$/);
    expect(buildPodcastMediaUrl('cover.jpg')).toMatch(/cover\.jpg$/);
    expect(buildPodcastDetailHref('ep-1')).toContain('ep-1');
    expect(
      buildPodcastRestUrl('/wp-json/mybpm/v1/list-podcasts', { page: 1 }),
    ).toContain('list-podcasts');
    expect(
      buildPodcastRestUrl('/wp-json/mybpm/v1/list-podcasts', { page: '' }),
    ).toContain('list-podcasts');
  });

  it('upgrades letterboxed YouTube thumbs to maxresdefault', () => {
    expect(
      buildPodcastMediaUrl(
        'https://img.youtube.com/vi/-ahuQmlDn7c/sddefault.jpg',
      ),
    ).toBe('https://img.youtube.com/vi/-ahuQmlDn7c/maxresdefault.jpg');
    expect(
      buildPodcastMediaUrl(
        'https://i.ytimg.com/vi/abc12345678/hqdefault.jpg',
      ),
    ).toBe('https://i.ytimg.com/vi/abc12345678/maxresdefault.jpg');
    expect(
      buildPodcastMediaUrl(
        'https://img.youtube.com/vi/abc12345678/maxresdefault.jpg',
      ),
    ).toBe('https://img.youtube.com/vi/abc12345678/maxresdefault.jpg');
  });
});
