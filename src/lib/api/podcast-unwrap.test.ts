import { unwrapPodcastList } from '@/lib/api/podcast-config';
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
    expect(unwrapPodcastList(list)).toEqual(list);
  });

  it('copies list-podcasts `id` into encoded_id when missing', () => {
    const item = {
      id: 'enc-from-list',
      title: 'From list-podcasts',
    };
    expect(unwrapPodcastList({ data: [item] })).toEqual([
      { ...item, encoded_id: 'enc-from-list' },
    ]);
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
