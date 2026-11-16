import { encodeBlogIdParam } from '@/lib/id-crypto';
import {
  mapBlogToModerationRow,
  mapBlogsToModerationRows,
} from '@/lib/mappers/blog-to-moderation';
import { sampleBlogItem, samplePendingBlogItem } from '@/fixtures/blog';

describe('blog-to-moderation', () => {
  it('maps published blog to approved queue', () => {
    const row = mapBlogToModerationRow(sampleBlogItem);
    expect(row?.queue).toBe('approved');
    expect(row?.published).toBe(true);
    expect(row?.contentType).toBe('written');
    expect(row?.reviewHref).toBe(
      `/review-submission/written/${encodeBlogIdParam(sampleBlogItem.blog_id)}`,
    );
  });

  it('maps pending status to pending queue', () => {
    expect(mapBlogToModerationRow(samplePendingBlogItem)?.queue).toBe(
      'pending',
    );
  });

  it('honors queue override', () => {
    expect(mapBlogToModerationRow(sampleBlogItem, 'pending')?.queue).toBe(
      'pending',
    );
  });

  it('returns null without title', () => {
    expect(
      mapBlogToModerationRow({ ...sampleBlogItem, blog_title: '' }),
    ).toBeNull();
  });

  it('guesses user type from author name', () => {
    expect(
      mapBlogToModerationRow({
        ...sampleBlogItem,
        author_name: 'Site Admin',
      })?.userType,
    ).toBe('Admin');
  });

  it('maps list and sorts by date', () => {
    const rows = mapBlogsToModerationRows([
      { ...sampleBlogItem, blog_id: 1, posted_date: '2026-01-01' },
      sampleBlogItem,
    ]);
    expect(rows[0].sourceId).toBe(String(sampleBlogItem.blog_id));
  });

  it('resolves state and district from master ids', () => {
    const row = mapBlogToModerationRow(
      {
        ...sampleBlogItem,
        author_state: undefined,
        author_city: undefined,
        author_address: undefined,
        author_state_id: 35,
        author_city_id: 726,
      },
      'pending',
      {
        states: [{ id: 35, name: 'UTTAR PRADESH', lgdcode: 1 }],
        districts: [
          { id: 726, name: 'LUCKNOW', state_id: 35, lgdcode: 2 },
        ],
      },
    );
    expect(row?.state).toBe('Uttar Pradesh');
    expect(row?.district).toBe('Lucknow');
  });

  it('prefers master ids over junk author_city and author_address', () => {
    const row = mapBlogToModerationRow(
      {
        ...sampleBlogItem,
        author_state: undefined,
        author_city: 'lko lko',
        author_address: 'dasd dsada, Delhi',
        author_state_id: 35,
        author_city_id: 745,
      },
      'pending',
      {
        states: [{ id: 35, name: 'UTTAR PRADESH', lgdcode: 1 }],
        districts: [
          { id: 745, name: 'GHAZIABAD', state_id: 35, lgdcode: 3 },
        ],
      },
    );
    expect(row?.state).toBe('Uttar Pradesh');
    expect(row?.district).toBe('Ghaziabad');
  });

  it('shows empty when state/city ids are 0 — ignores author_address', () => {
    const row = mapBlogToModerationRow({
      ...sampleBlogItem,
      author_state: undefined,
      author_city: undefined,
      author_address: 'testtest',
      author_state_id: 0,
      author_city_id: 0,
    });
    expect(row?.state).toBe('—');
    expect(row?.district).toBe('—');
  });

  it('uses fetch-blog-details state and district when master ids are missing', () => {
    const row = mapBlogToModerationRow({
      ...sampleBlogItem,
      author_state: undefined,
      author_city: 'lko lko',
      author_address: 'dasd dsada, Delhi',
      author_state_id: 0,
      author_city_id: 0,
      state: 'DELHI',
      district: 'EAST DELHI',
    });
    expect(row?.state).toBe('Delhi');
    expect(row?.district).toBe('East Delhi');
  });

  it('uses author_state and author_district when state and district are absent', () => {
    const row = mapBlogToModerationRow({
      ...sampleBlogItem,
      author_state: 'UTTAR PRADESH',
      author_district: 'LUCKNOW',
      author_state_id: 0,
      author_city_id: 0,
    });
    expect(row?.state).toBe('Uttar Pradesh');
    expect(row?.district).toBe('Lucknow');
  });
});
