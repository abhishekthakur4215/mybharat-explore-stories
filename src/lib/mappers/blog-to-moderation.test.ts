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
    expect(row?.reviewHref).toContain('/review-submission/written/');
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
});
