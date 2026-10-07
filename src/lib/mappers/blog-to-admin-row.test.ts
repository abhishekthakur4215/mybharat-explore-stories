import {
  adminStatusToBlogStatuses,
  mapBlogStatusToAdmin,
  mapBlogToAdminStoryRow,
} from './blog-to-admin-row';

describe('blog-to-admin-row mapper', () => {
  it('maps WP blog to Blog admin row', () => {
    const row = mapBlogToAdminStoryRow({
      blog_id: 101,
      blog_title: 'Empowering Youth',
      blog_description: '<p>Body</p>',
      category_id: 1,
      category_name: 'Youth Stories',
      blog_cover_image: '',
      posted_date: '2026-07-25T10:00:00.000Z',
      blog_status: 1,
      author_user_id: 1,
      author_user_mbp_id: 'MBP1',
      author_name: 'Rahul Singh',
      blog_post_code: 9,
    });

    expect(row).toMatchObject({
      id: 'written-101',
      title: 'Empowering Youth',
      type: 'Blog',
      category: 'Youth Stories',
      createdBy: 'Rahul Singh',
      status: 'Published',
      views: '—',
      likes: '—',
    });
    expect(row?.dateCreated).toMatch(/25/);
  });

  it('maps blog statuses for management Publish/Unpublished/Draft/Pending/Rejected', () => {
    expect(mapBlogStatusToAdmin(0)).toBe('Unpublished');
    expect(mapBlogStatusToAdmin(4)).toBe('Draft');
    expect(mapBlogStatusToAdmin(1)).toBe('Published');
    expect(mapBlogStatusToAdmin(3)).toBe('Pending');
    expect(mapBlogStatusToAdmin(2)).toBe('Rejected');
  });

  it('maps status filter to blog_status arrays', () => {
    expect(adminStatusToBlogStatuses([])).toEqual([0, 4, 1, 3, 2]);
    expect(adminStatusToBlogStatuses(['Draft'])).toEqual([4]);
    expect(adminStatusToBlogStatuses(['Unpublished'])).toEqual([0]);
    expect(adminStatusToBlogStatuses(['Pending'])).toEqual([3]);
    expect(adminStatusToBlogStatuses(['Rejected'])).toEqual([2]);
    expect(adminStatusToBlogStatuses(['Published'])).toEqual([1]);
    expect(adminStatusToBlogStatuses(['Published', 'Pending'])).toEqual([
      1, 3,
    ]);
    expect(adminStatusToBlogStatuses(['Draft', 'Unpublished'])).toEqual([4, 0]);
  });

  it('returns null without title or id', () => {
    expect(
      mapBlogToAdminStoryRow({
        blog_id: 0,
        blog_title: 'X',
        blog_description: '',
        category_id: 1,
        category_name: '',
        blog_cover_image: '',
        posted_date: '',
        blog_status: 1,
        author_user_id: 1,
        author_user_mbp_id: '',
        author_name: '',
        blog_post_code: 1,
      }),
    ).toBeNull();
  });
});
