import {
  dedupePodcastModerationRows,
  mapPodcastToModerationRow,
} from '@/lib/mappers/podcast-to-moderation';
import { samplePodcastItem } from '@/fixtures/podcast';

describe('podcast-to-moderation', () => {
  it('maps published podcast to approved queue', () => {
    const row = mapPodcastToModerationRow(samplePodcastItem);
    expect(row?.queue).toBe('approved');
    expect(row?.contentType).toBe('podcast');
    expect(row?.id).toMatch(/^podcast-/);
  });

  it('maps pending statuses', () => {
    for (const status of ['pending', 'draft', 'inactive', '0', '3']) {
      expect(
        mapPodcastToModerationRow({ ...samplePodcastItem, status })?.queue,
      ).toBe('pending');
    }
  });

  it('returns null without id/title', () => {
    expect(mapPodcastToModerationRow({ title: '' })).toBeNull();
  });

  it('dedupes slug vs encoded_id and matching titles', () => {
    const bySlug = mapPodcastToModerationRow({
      ...samplePodcastItem,
      slug: 'nari-shakti',
      encoded_id: undefined,
      status: 'active',
    });
    const byEncoded = mapPodcastToModerationRow({
      ...samplePodcastItem,
      slug: undefined,
      encoded_id: 'enc-1',
      title: samplePodcastItem.title,
      status: 'active',
    });
    expect(bySlug && byEncoded).toBeTruthy();
    const deduped = dedupePodcastModerationRows([bySlug!, byEncoded!]);
    expect(deduped).toHaveLength(1);
  });

  it('maps fallback fields, user types, location, and missing date', () => {
    const admin = mapPodcastToModerationRow({
      id: 'admin-1',
      post_title: 'Admin episode',
      interviewer_name: 'Platform Admin',
      guests: [{ location: 'Goa' }],
    });
    expect(admin).toMatchObject({
      userType: 'Admin',
      state: 'Goa',
      dateLabel: '—',
      dateIso: undefined,
      queue: 'approved',
    });

    const volunteer = mapPodcastToModerationRow({
      id: 'volunteer-1',
      title: 'Volunteer episode',
      interviewer_name: 'Community Volunteer',
      interviewer_designation: 'Delhi',
      posted_date: '2026-07-17',
    });
    expect(volunteer).toMatchObject({
      userType: 'Volunteer',
      state: 'Delhi',
      dateIso: '2026-07-17',
    });
  });
});
