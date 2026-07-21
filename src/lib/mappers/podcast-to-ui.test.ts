import {
  extractYouTubeVideoId,
  formatPodcastDate,
  mapPodcastItemToDetailContent,
  mapPodcastItemToEpisode,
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
    expect(episode?.href).toContain('/success-stories/podcasts/');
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
});
