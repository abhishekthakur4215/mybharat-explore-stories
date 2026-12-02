import {
  adminStatusesToReelStatuses,
  mapReelItemToAdminStoryRow,
  mapReelStatusToAdmin,
} from './reel-to-admin-row';

describe('reel-to-admin-row', () => {
  it('maps reel statuses to admin labels', () => {
    expect(mapReelStatusToAdmin('PUBLISHED')).toBe('Published');
    expect(mapReelStatusToAdmin('DRAFT')).toBe('Draft');
    expect(mapReelStatusToAdmin('UNPUBLISHED')).toBe('Unpublished');
    expect(mapReelStatusToAdmin('unpublished')).toBe('Unpublished');
    expect(mapReelStatusToAdmin('PENDING')).toBe('Pending');
    expect(mapReelStatusToAdmin('SCHEDULED')).toBe('Pending');
    expect(mapReelStatusToAdmin('REJECTED')).toBe('Rejected');
  });

  it('maps My Stories status filter labels to fetch-reels statuses', () => {
    expect(adminStatusesToReelStatuses([])).toEqual([]);
    expect(adminStatusesToReelStatuses(['All'])).toEqual([]);
    expect(adminStatusesToReelStatuses(['Pending'])).toEqual(['PENDING', 'SCHEDULED']);
    expect(adminStatusesToReelStatuses(['Draft', 'Published', 'Draft'])).toEqual([
      'DRAFT',
      'PUBLISHED',
    ]);
    expect(adminStatusesToReelStatuses(['Unpublished', 'Rejected'])).toEqual([
      'UNPUBLISHED',
      'REJECTED',
    ]);
  });
  it('maps a fetch-reels item to an AdminStoryRow', () => {
    const row = mapReelItemToAdminStoryRow({
      id: 'reel-1',
      title: 'Youth moment',
      status: 'PUBLISHED',
      category_name: 'Volunteering',
      creator_name: 'Asha',
      created_at: '2026-01-15T10:00:00+05:30',
      view_count: 42,
      like_count: 7,
    });
    expect(row).toMatchObject({
      id: 'reel-1',
      title: 'Youth moment',
      type: 'Reel',
      category: 'Volunteering',
      createdBy: 'Asha',
      status: 'Published',
      views: '42',
      likes: '7',
    });
  });

  it('resolves category from alternate API shapes', () => {
    expect(
      mapReelItemToAdminStoryRow({
        id: 'r2',
        title: 'Alt category string',
        category: 'Events',
      })?.category,
    ).toBe('Events');
    expect(
      mapReelItemToAdminStoryRow({
        id: 'r3',
        title: 'Alt category object',
        category: { name: 'Youth Leadership' },
      })?.category,
    ).toBe('Youth Leadership');
    expect(
      mapReelItemToAdminStoryRow({
        id: 'r4',
        title: 'Tag only without map',
        tag_name: 'Community Service,Leadership',
      })?.category,
    ).toBe('—');
    expect(
      mapReelItemToAdminStoryRow(
        {
          id: 'r5',
          title: 'Tag mapped to CDN category',
          tag_name: 'Community Service',
        },
        {
          categoryTagsMap: {
            Volunteering: ['Community Service', 'NYV'],
          },
        },
      )?.category,
    ).toBe('Volunteering');
  });

  it('returns null when id or title is missing', () => {
    expect(mapReelItemToAdminStoryRow({ id: '', title: 'x' })).toBeNull();
    expect(mapReelItemToAdminStoryRow({ id: 'r1', title: '' })).toBeNull();
  });
});
