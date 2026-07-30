import { unwrapPodcastList } from '@/lib/api/podcast-unwrap';
import type { PodcastApiItem } from '@/types/podcast';

const sampleItem: PodcastApiItem = {
  slug: 'ep-1',
  title: 'Episode One',
};

describe('unwrapPodcastList', () => {
  it('returns empty array for nullish payloads', () => {
    expect(unwrapPodcastList(null)).toEqual([]);
    expect(unwrapPodcastList(undefined)).toEqual([]);
  });

  it('returns arrays as-is', () => {
    const list = [sampleItem];
    expect(unwrapPodcastList(list)).toBe(list);
  });

  it('unwraps podcasts, items, results, and data arrays', () => {
    expect(unwrapPodcastList({ podcasts: [sampleItem] })).toEqual([sampleItem]);
    expect(unwrapPodcastList({ items: [sampleItem] })).toEqual([sampleItem]);
    expect(unwrapPodcastList({ results: [sampleItem] })).toEqual([sampleItem]);
    expect(unwrapPodcastList({ data: [sampleItem] })).toEqual([sampleItem]);
  });

  it('unwraps nested data.podcasts and data.items', () => {
    expect(
      unwrapPodcastList({ data: { podcasts: [sampleItem] } }),
    ).toEqual([sampleItem]);
    expect(unwrapPodcastList({ data: { items: [sampleItem] } })).toEqual([
      sampleItem,
    ]);
  });

  it('returns empty array for unrecognized shapes', () => {
    expect(unwrapPodcastList({ data: { other: [] } })).toEqual([]);
    expect(unwrapPodcastList({ message: 'ok' })).toEqual([]);
  });
});
