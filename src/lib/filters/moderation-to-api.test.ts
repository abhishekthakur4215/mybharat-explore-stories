import {
  toPodcastModerationListFilters,
  toWrittenModerationFilters,
} from '@/lib/filters/moderation-to-api';
import { EMPTY_MODERATION_FILTERS } from '@/data/moderation';

describe('toWrittenModerationFilters', () => {
  it('maps UI filters for pending without publish status', () => {
    const result = toWrittenModerationFilters(
      {
        ...EMPTY_MODERATION_FILTERS,
        title: 'Hello',
        dateFrom: '2026-07-01',
        dateTo: '2026-07-31',
        publishStatus: '1',
      },
      'pending',
    );
    expect(result.title).toBe('Hello');
    expect(result.dateFrom).toBe('2026-07-01');
    expect(result.dateTo).toBe('2026-07-31');
    expect(result.status).toBeUndefined();
  });

  it('maps podcast moderation filters into the list payload', () => {
    expect(
      toPodcastModerationListFilters({
        ...EMPTY_MODERATION_FILTERS,
        states: [' Maharashtra '],
        districts: ['Pune', 'Nashik'],
        userName: ' Anita ',
        mbpId: ' MBP-9 ',
        dateFrom: '2026-01-01',
        dateTo: '2026-01-31',
        category: 'Health',
        title: 'Episode',
      }),
    ).toEqual({
      author_name: 'Anita',
      author_user_mbp_id: 'MBP-9',
      author_state: 'Maharashtra',
      author_district: ['Pune', 'Nashik'],
      from_date: '2026-01-01',
      to_date: '2026-01-31',
      category_name: 'Health',
      title: 'Episode',
    });
  });

  it('omits empty podcast moderation filters', () => {
    expect(toPodcastModerationListFilters(EMPTY_MODERATION_FILTERS)).toEqual({
      author_name: undefined,
      author_user_mbp_id: undefined,
      author_state: undefined,
      author_district: undefined,
      from_date: undefined,
      to_date: undefined,
      category_name: undefined,
      title: undefined,
    });
  });

  it('includes publish status for approved mode', () => {
    const result = toWrittenModerationFilters(
      { ...EMPTY_MODERATION_FILTERS, publishStatus: '1' },
      'approved',
    );
    expect(result.status).toBe('1');
  });
});
