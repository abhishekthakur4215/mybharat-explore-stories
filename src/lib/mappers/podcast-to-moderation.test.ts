import {
  dedupePodcastApiItems,
  dedupePodcastModerationRows,
  mapPodcastToModerationRow,
} from '@/lib/mappers/podcast-to-moderation';
import { samplePodcastItem } from '@/fixtures/podcast';

describe('podcast-to-moderation', () => {
  it('maps published podcast to approved queue', () => {
    const row = mapPodcastToModerationRow({
      ...samplePodcastItem,
      status: 'active',
    });
    expect(row?.queue).toBe('approved');
    expect(row?.contentType).toBe('podcast');
    expect(row?.id).toMatch(/^podcast-/);
    expect(row?.published).toBe(true);
    expect(row?.statusDisplay).toBe('Approved');
  });

  it('maps unpublished draft on approved queue with toggle off', () => {
    const row = mapPodcastToModerationRow(
      {
        ...samplePodcastItem,
        status: 'draft',
      },
      'approved',
    );
    expect(row?.queue).toBe('approved');
    expect(row?.published).toBe(false);
    expect(row?.statusDisplay).toBe('Unpublished');
  });

  it('maps pending statuses including rejected code 2', () => {
    for (const status of ['pending', 'draft', 'inactive', '0', '3', 4, 2]) {
      expect(
        mapPodcastToModerationRow({ ...samplePodcastItem, status })?.queue,
      ).toBe('pending');
    }
  });

  it('treats missing status as pending, not approved', () => {
    const row = mapPodcastToModerationRow({
      id: 3431,
      encoded_id: 'enc-long',
      title: 'Episode',
      published_date: '2026-08-21 10:00:00',
      guests: [{ intro: 'Noida' }],
    });
    expect(row).toMatchObject({
      queue: 'pending',
      statusDisplay: 'Pending',
      sourceId: '3431',
      dateLabel: expect.stringMatching(/21/),
    });
    expect(row).not.toHaveProperty('state');
    expect(row).not.toHaveProperty('district');
  });

  it('honors queue override from pending review link', () => {
    const row = mapPodcastToModerationRow(
      {
        id: 3431,
        title: 'Episode',
        status: 'active',
      },
      'pending',
    );
    expect(row?.queue).toBe('pending');
    expect(row?.statusDisplay).toBe('Pending');
  });

  it('returns null without id/title', () => {
    expect(mapPodcastToModerationRow({ title: '' })).toBeNull();
  });

  it('dedupes API items across slug and encoded_id for the same podcast', () => {
    const deduped = dedupePodcastApiItems([
      {
        slug: 'yoga-episode',
        title: 'Yoga',
        status: 'active',
        post_id: '100',
      },
      {
        encoded_id: 'enc-yoga',
        slug: 'yoga-episode',
        title: 'Yoga',
        status: 'rejected',
        post_id: '100',
      },
      {
        encoded_id: 'enc-other',
        slug: 'other-episode',
        title: 'Yoga',
        status: 'active',
        post_id: '101',
      },
    ]);

    expect(deduped).toHaveLength(2);
    expect(deduped[0]?.status).toBe('active');
    expect(deduped[0]?.slug).toBe('yoga-episode');
    expect(deduped[1]?.encoded_id).toBe('enc-other');
  });

  it('dedupes unstable numeric ids with the same title, date, category, and status', () => {
    const duplicateRows = [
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
      {
        id: '9003',
        title: 'Posting Podcast on 25:08:26',
        publish_date: '2026-08-25',
        interviewer_designation: 'Youth Leadership',
        status: '4',
      },
    ];

    expect(dedupePodcastApiItems(duplicateRows)).toHaveLength(1);
  });

  it('dedupes repeated ids but keeps distinct episodes with the same title', () => {
    const first = mapPodcastToModerationRow({
      ...samplePodcastItem,
      encoded_id: 'enc-1',
      slug: undefined,
      id: undefined,
      podcast_id: undefined,
      title: 'Same title',
      status: 'active',
    });
    const duplicate = mapPodcastToModerationRow({
      ...samplePodcastItem,
      encoded_id: 'enc-1',
      slug: undefined,
      id: undefined,
      podcast_id: undefined,
      title: 'Same title',
      status: 'active',
    });
    const second = mapPodcastToModerationRow({
      ...samplePodcastItem,
      encoded_id: 'enc-2',
      slug: undefined,
      id: undefined,
      podcast_id: undefined,
      title: 'Same title',
      status: 'inactive',
    });
    expect(first && duplicate && second).toBeTruthy();
    const deduped = dedupePodcastModerationRows([first!, duplicate!, second!]);
    expect(deduped).toHaveLength(2);
    expect(deduped.map((row) => row.sourceId).sort()).toEqual(['enc-1', 'enc-2']);
  });

  it('maps fallback fields, user types, district, and missing date', () => {
    const admin = mapPodcastToModerationRow({
      id: 'admin-1',
      post_title: 'Admin episode',
      interviewer_name: 'Platform Admin',
      guests: [{ intro: 'Goa' }],
      status: 'active',
    });
    expect(admin).toMatchObject({
      userType: 'Admin',
      dateLabel: '—',
      dateIso: undefined,
      queue: 'approved',
    });

    const volunteer = mapPodcastToModerationRow({
      id: 'volunteer-1',
      title: 'Volunteer episode',
      interviewer_name: 'Community Volunteer',
      posted_date: '2026-07-17',
      status: 'inactive',
    });
    expect(volunteer).toMatchObject({
      userType: 'Volunteer',
      dateIso: '2026-07-17',
      queue: 'pending',
    });
  });
});
