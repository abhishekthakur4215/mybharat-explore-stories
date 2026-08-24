import {
  extractYouTubeVideoId,
  formatPodcastDate,
  isYouTubeThumbnailUrl,
  mapPodcastItemToDetailContent,
  mapPodcastItemToEpisode,
  mergePodcastEpisodes,
  podcastEpisodeToJourneyItem,
  preferPodcastThumbnail,
  resolvePodcastCategoryTags,
  resolvePodcastId,
  resolvePodcastVideo,
} from '@/lib/mappers/podcast-to-ui';
import { samplePodcastItem } from '@/fixtures/podcast';
import { matchesJourneyFilters } from '@/lib/filters/apply-journey-filters';
import { EMPTY_JOURNEY_FILTERS } from '@/data/journey-filters';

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

  it('resolves category tags for journeys display and filters', () => {
    expect(
      resolvePodcastCategoryTags({
        slug: 'detail-style',
        title: 'T',
        tags: ['Podcast', 'Informative Discussion', 'Youth & Opportunities'],
      }),
    ).toEqual([
      'Podcast',
      'Informative Discussion',
      'Youth & Opportunities',
    ]);

    expect(
      resolvePodcastCategoryTags({
        slug: 'cat',
        title: 'T',
        categories: ['Success &amp; Achievements'],
      }),
    ).toEqual(['Success & Achievements']);

    expect(
      resolvePodcastCategoryTags({
        slug: 'marker',
        title: 'T',
        description: '<!--ss-category:Volunteering-->\nTeaser',
      }),
    ).toEqual(['Volunteering']);

    expect(
      resolvePodcastCategoryTags({
        slug: 'stash',
        title: 'T',
        interviewer_toggle: 0,
        interviewer_designation: 'Youth Leadership',
      }),
    ).toEqual(['Youth Leadership']);

    const episode = mapPodcastItemToEpisode({
      slug: 'journey-cat',
      title: 'Category Episode',
      description: 'Body',
      tags: ['Podcast', 'Informative Discussion', 'Youth & Opportunities'],
    });
    const journey = podcastEpisodeToJourneyItem(episode!);
    expect(journey.tag).toBe('Podcast');
    expect(journey.tags).toEqual([
      'Podcast',
      'Informative Discussion',
      'Youth & Opportunities',
    ]);
    expect(
      matchesJourneyFilters(journey, {
        ...EMPTY_JOURNEY_FILTERS,
        categories: ['Youth & Opportunities'],
      }),
    ).toBe(true);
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

  it('prefers uploaded cover over YouTube auto-thumbnail', () => {
    expect(
      isYouTubeThumbnailUrl(
        'https://img.youtube.com/vi/abc12345678/sddefault.jpg',
      ),
    ).toBe(true);
    expect(
      preferPodcastThumbnail(
        'https://img.youtube.com/vi/abc12345678/sddefault.jpg',
        'https://cdn-beta.mybharats.in/wp-content/uploads/podcastimages/cover.png',
      ),
    ).toContain('cdn-beta.mybharats.in');

    const detail = mapPodcastItemToDetailContent({
      slug: 'cover-test',
      title: 'Cover Test',
      description: 'Body',
      thumbnail: 'https://img.youtube.com/vi/5s-lvoJpMTY/sddefault.jpg',
      featured_image:
        'https://cdn-beta.mybharats.in/wp-content/uploads/podcastimages/building.png',
    });
    expect(detail?.imageSrc).toContain('cdn-beta.mybharats.in');
  });

  it('keeps legacy YouTube AJAX covers on listing episodes', () => {
    const episode = mapPodcastItemToEpisode({
      slug: 'legacy-cover',
      title: 'Legacy Cover',
      description: 'Body',
      thumbnail: 'https://img.youtube.com/vi/5s-lvoJpMTY/sddefault.jpg',
    });
    expect(episode?.imageSrc).toMatch(/youtube|ytimg/i);
  });

  it('uses env CDN journeys fallback when episode has no cover', () => {
    const episode = mapPodcastItemToEpisode({
      slug: 'no-cover',
      title: 'No Cover',
      description: 'Body',
    });
    expect(episode?.imageSrc).toContain('journeys/podcast-1.jpg');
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
      interviewer_toggle: 1,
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
    expect(detail?.author).toBe('Aarav');
    expect(detail?.guests?.[0]).toMatchObject({
      name: 'Aryan',
      role: 'Dev, Test data',
    });
    expect(detail?.guests?.[0]?.imageSrc).toBeUndefined();
    expect(detail?.interviewer?.imageSrc).toBeUndefined();
  });

  it('shows interviewer for legacy payloads that omit interviewer_toggle', () => {
    const detail = mapPodcastItemToDetailContent({
      slug: 'legacy-people',
      title: 'Legacy Episode',
      description: 'Body',
      interviewer_name: 'Aarav',
      interviewer_designation: 'CTO',
      guests: [{ name: 'Aryan', designation: 'Dev', intro: 'Test data' }],
    });
    expect(detail?.interviewer).toMatchObject({ name: 'Aarav', role: 'CTO' });
    expect(detail?.guests?.[0]?.name).toBe('Aryan');
  });

  it('hides interviewer block when toggle is off (creator/category stash)', () => {
    const detail = mapPodcastItemToDetailContent({
      slug: 'stash-fields',
      title: 'Episode',
      description: '<!--ss-category:Youth Leadership-->\nQuick teaser\n\n<p>Full about body</p>',
      interviewer_toggle: 0,
      interviewer_name: 'Aishwarya singh',
      interviewer_designation: 'Youth Leadership',
    });
    expect(detail?.interviewer).toBeUndefined();
    expect(detail?.author).toBe('Aishwarya singh');
    expect(detail?.description).toBe('Quick teaser');
    expect(detail?.body.join(' ')).toMatch(/Full about body/);
    expect(detail?.tags).toContain('Youth Leadership');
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
