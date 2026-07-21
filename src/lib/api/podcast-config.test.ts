import {
  buildPodcastDetailHref,
  buildPodcastMediaUrl,
  buildPodcastRestUrl,
  getPodcastApiHostname,
  getPodcastCdnHostname,
  isPodcastApiConfigured,
} from '@/lib/api/podcast-config';

describe('podcast-config helpers', () => {
  it('reports API configured in test env', () => {
    expect(isPodcastApiConfigured()).toBe(true);
    expect(getPodcastCdnHostname().length).toBeGreaterThan(0);
    expect(getPodcastApiHostname()).toBeTruthy();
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
});
