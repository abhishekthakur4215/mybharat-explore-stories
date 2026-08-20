import {
  extractYouTubeVideoId,
  formatPodcastDate,
  mapPodcastItemToDetailContent,
  mapPodcastItemToEpisode,
  mergePodcastEpisodes,
  resolvePodcastId,
  resolvePodcastVideo,
} from '@/lib/mappers/podcast-to-ui';
import { samplePodcastItem } from '@/fixtures/podcast';

describe('podcast-to-ui', () => {
  it('resolves podcast id from slug/id fields', () => {
    expect(resolvePodcastId(samplePodcastItem)).toBe('bridging-cultures');
    expect(resolvePodcastId({ id: 9 })).toBe('9');
    expect(resolvePodcastId({})).toBe('');
  });

  it('formats podcast dates', () => {
    expect(formatPodcastDate('Published: 2026-07-15 | 10:00 AM')).toMatch(
      /2026/,
    );
    expect(formatPodcastDate('')).toBe('');
    expect(formatPodcastDate('15 July, 2026')).toMatch(/July|2026/);
  });

  it('maps episode or returns null', () => {
    const episode = mapPodcastItemToEpisode(samplePodcastItem, 0);
    expect(episode?.title).toBe(samplePodcastItem.title);
    expect(episode?.href).toContain('/podcasts/');
    expect(mapPodcastItemToEpisode({ title: 'No id' })).toBeNull();
  });

  it('extracts YouTube ids from watch, embed, shorts, and thumbnails', () => {
    expect(
      extractYouTubeVideoId('https://www.youtube.com/watch?v=abc123def45'),
    ).toBe('abc123def45');
    expect(
      extractYouTubeVideoId('https://www.youtube.com/embed/-ahuQmlDn7c'),
    ).toBe('-ahuQmlDn7c');
    expect(
      extractYouTubeVideoId('https://www.youtube.com/shorts/SHORTSID123'),
    ).toBe('SHORTSID123');
    expect(
      extractYouTubeVideoId(
        'https://img.youtube.com/vi/-ahuQmlDn7c/sddefault.jpg',
      ),
    ).toBe('-ahuQmlDn7c');
    expect(extractYouTubeVideoId('-ahuQmlDn7c')).toBe('-ahuQmlDn7c');
  });

  it('omits likes on detail when API has no count', () => {
    const detail = mapPodcastItemToDetailContent({
      slug: 'no-likes',
      title: 'No Likes Yet',
      description: 'An episode.',
      views: 100,
    });
    expect(detail?.views).toMatch(/100/);
    expect(detail?.likes).toBe('');
  });

  it('maps likes when API provides a count', () => {
    const detail = mapPodcastItemToDetailContent({
      slug: 'with-likes',
      title: 'With Likes',
      description: 'An episode.',
      likes: 42,
    });
    expect(detail?.likes).toMatch(/42/);
  });

  it('maps interviewer and about-episode summary from API fields', () => {
    const detail = mapPodcastItemToDetailContent({
      slug: 'with-people',
      title: 'Youth Voices',
      description: 'Episode body.',
      episode: 9,
      interviewer_name: 'Aarav',
      interviewer_designation: 'CTO',
      guests: [
        {
          name: 'Aryan',
          designation: 'Dev',
          intro: 'Test data',
        },
      ],
    });

    expect(detail?.episode).toMatch(/9/);
    expect(detail?.summaryTitle).toBe('About The Episode');
    expect(detail?.interviewer).toMatchObject({
      name: 'Aarav',
      role: 'CTO',
    });
    expect(detail?.author).toBe('Aarav, CTO');
    expect(detail?.guests?.[0]).toMatchObject({
      name: 'Aryan',
      role: 'Dev, Test data',
    });
    expect(detail?.guests?.[0]?.imageSrc).toBeUndefined();
    expect(detail?.interviewer?.imageSrc).toBeUndefined();
  });

  it('uses short description in hero only when distinct from body', () => {
    const withShort = mapPodcastItemToDetailContent({
      slug: 'with-short',
      title: 'Episode',
      short_description: 'Quick teaser for the episode.',
      description: 'Full episode body with more detail.',
    });
    expect(withShort?.description).toBe('Quick teaser for the episode.');
    expect(withShort?.body.join(' ')).toMatch(/Full episode body/);

    const duplicateOnly = mapPodcastItemToDetailContent({
      slug: 'full-only',
      title: 'Episode',
      description: 'This video brings an insightful and engaging discussion.',
    });
    expect(duplicateOnly?.description).toBe('');
    expect(duplicateOnly?.body[0]).toMatch(/This video brings/);
  });

  it('merges featured and catalog episodes with featured first', () => {
    const featured = [
      { id: 'b', title: 'Featured B' },
      { id: 'a', title: 'Featured A duplicate' },
    ] as Parameters<typeof mergePodcastEpisodes>[0];
    const catalog = [
      { id: 'a', title: 'Catalog A' },
      { id: 'c', title: 'Catalog C' },
    ] as Parameters<typeof mergePodcastEpisodes>[1];

    expect(mergePodcastEpisodes(featured, catalog).map((item) => item.id)).toEqual([
      'b',
      'a',
      'c',
    ]);
  });
});
