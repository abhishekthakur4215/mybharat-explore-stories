import {
  adminStatusToPodcastListStatus,
  adminStatusToPodcastStatuses,
  mapPodcastEpisodeToAdminStoryRow,
  mapPodcastItemToAdminStoryRow,
  mapPodcastItemsToAdminStoryRows,
  mapPodcastStatusToAdmin,
} from './podcast-to-admin-row';
import { PODCAST_MODERATION_STATUS } from '@/lib/api/podcast-config';

describe('podcast-to-admin-row mapper', () => {
  it('maps API item with slug to admin row', () => {
    const row = mapPodcastItemToAdminStoryRow({
      slug: 'my-journey',
      title: 'My Journey with MY Bharat',
      categories: ['Volunteering'],
      interviewer_name: 'Host',
      publish_date: '2026-07-15T10:00:00.000Z',
      status: 'active',
      views: 12400,
      likes: 3200,
    });

    expect(row).toMatchObject({
      id: 'my-journey',
      title: 'My Journey with MY Bharat',
      type: 'Podcast',
      category: 'Volunteering',
      createdBy: 'Host',
      status: 'Published',
      views: '12400',
      likes: '3200',
    });
    expect(row?.dateCreated).toMatch(/15/);
  });

  it('maps view_count alias when views is omitted', () => {
    const row = mapPodcastItemToAdminStoryRow({
      slug: 'views-alias',
      title: 'Views Alias',
      status: 'active',
      view_count: 0,
    });
    expect(row?.views).toBe('0');
  });

  it('decodes HTML entities in category and title', () => {
    const row = mapPodcastItemToAdminStoryRow({
      slug: 'yoga-ep',
      title: 'Yoga &amp; wellness',
      categories: ['Success &amp; Achievements'],
      status: 'active',
    });

    expect(row).toMatchObject({
      title: 'Yoga & wellness',
      category: 'Success & Achievements',
    });
  });

  it('uses interviewer_designation as category and author fallback', () => {
    const row = mapPodcastItemToAdminStoryRow(
      {
        id: 'enc-1',
        title: 'Episode',
        interviewer_name: '',
        interviewer_designation: 'Youth Leadership',
        status: 'active',
      },
      { createdByFallback: 'Aishwarya singh' },
    );
    expect(row).toMatchObject({
      category: 'Youth Leadership',
      createdBy: 'Aishwarya singh',
    });
  });

  it('returns null without id or title', () => {
    expect(mapPodcastItemToAdminStoryRow({ title: 'No id' })).toBeNull();
    expect(mapPodcastItemToAdminStoryRow({ slug: 'x' })).toBeNull();
  });

  it('maps pending status to Pending', () => {
    const row = mapPodcastItemToAdminStoryRow({
      slug: 'draft-ep',
      title: 'Draft episode',
      status: 'pending',
    });
    expect(row?.status).toBe('Pending');
  });

  it('maps numeric and legacy string statuses', () => {
    expect(mapPodcastStatusToAdmin(4)).toBe('Unpublished');
    expect(mapPodcastStatusToAdmin(3)).toBe('Pending');
    expect(mapPodcastStatusToAdmin(2)).toBe('Rejected');
    expect(mapPodcastStatusToAdmin(1)).toBe('Published');
    expect(mapPodcastStatusToAdmin(0)).toBe('Unpublished');
    expect(mapPodcastStatusToAdmin('draft')).toBe('Unpublished');
    expect(mapPodcastStatusToAdmin('inactive')).toBe('Pending');
  });

  it('maps adminStatusToPodcastListStatus like article single-filter parity', () => {
    expect(adminStatusToPodcastListStatus(['Draft'])).toBe(4);
    expect(adminStatusToPodcastListStatus(['Rejected'])).toBe(2);
    expect(adminStatusToPodcastListStatus(['Pending'])).toBe(3);
    expect(adminStatusToPodcastListStatus(['Published'])).toBe(1);
    expect(adminStatusToPodcastListStatus(['Unpublished'])).toBe(0);
    expect(adminStatusToPodcastListStatus([])).toBeUndefined();
    expect(adminStatusToPodcastListStatus(['Draft', 'Pending'])).toBeUndefined();
  });

  it('maps adminStatusToPodcastStatuses for single filter', () => {
    expect(adminStatusToPodcastStatuses(['Draft'])).toEqual([4]);
    expect(adminStatusToPodcastStatuses(['Rejected'])).toEqual([2]);
    expect(adminStatusToPodcastStatuses(['Pending'])).toEqual([3]);
    expect(adminStatusToPodcastStatuses(['Published'])).toEqual([1]);
    expect(adminStatusToPodcastStatuses(['Unpublished'])).toEqual([0]);
  });

  it('maps empty status filter to default management buckets', () => {
    expect(adminStatusToPodcastStatuses([])).toEqual([1, 2, 3, 4]);
  });

  it('dedupes admin rows when API repeats unstable numeric ids', () => {
    const rows = mapPodcastItemsToAdminStoryRows([
      {
        id: '9001',
        title: 'Posting Podcast on 25:08:26',
        publish_date: '2026-08-25',
        interviewer_designation: 'Youth Leadership',
        status: '4',
      },
      {
        id: '9002',
        title: 'Posting Podcast on 25:08:26',
        publish_date: '2026-08-25',
        interviewer_designation: 'Youth Leadership',
        status: '4',
      },
    ]);

    expect(rows).toHaveLength(1);
    expect(rows[0]?.title).toBe('Posting Podcast on 25:08:26');
    expect(rows[0]?.status).toBe('Unpublished');
  });

  it('maps inactive status to Pending and draft to Unpublished', () => {
    expect(
      mapPodcastItemToAdminStoryRow({
        slug: 'inactive-ep',
        title: 'Inactive episode',
        status: 'inactive',
      })?.status,
    ).toBe('Pending');
    expect(
      mapPodcastItemToAdminStoryRow({
        slug: 'draft-ep-2',
        title: 'Draft episode 2',
        status: 'draft',
      })?.status,
    ).toBe('Unpublished');
  });

  it('maps rejected status to Rejected', () => {
    expect(
      mapPodcastItemToAdminStoryRow({
        slug: 'rejected-ep',
        title: 'Rejected episode',
        status: 'rejected',
      })?.status,
    ).toBe('Rejected');
    expect(
      mapPodcastItemToAdminStoryRow({
        slug: 'rejected-ep-2',
        title: 'Rejected episode 2',
        status: '2',
      })?.status,
    ).toBe('Rejected');
  });

  it('maps episode card and list helper', () => {
    const row = mapPodcastEpisodeToAdminStoryRow({
      id: 'ideas-to-impact',
      episode: 'Ep 2',
      tags: ['Innovation'],
      title: 'From Ideas to Impact',
      description: 'Desc',
      summaryTitle: 'Summary',
      duration: '24m',
      likes: '4.1K Likes',
      views: '10.8K Views',
      date: '22 July, 2026',
      imageSrc: '/x.jpg',
      imageAlt: 'alt',
    });

    expect(row).toMatchObject({
      id: 'ideas-to-impact',
      type: 'Podcast',
      category: 'Innovation',
      views: '10.8K',
      likes: '4.1K',
      status: 'Published',
    });

    expect(
      mapPodcastItemsToAdminStoryRows([
        { slug: 'a', title: 'A' },
        { title: 'Missing id' },
      ]),
    ).toHaveLength(1);
  });
});
