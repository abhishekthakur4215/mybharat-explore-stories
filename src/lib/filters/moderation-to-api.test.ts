import { toWrittenModerationFilters } from '@/lib/filters/moderation-to-api';
import { EMPTY_MODERATION_FILTERS } from '@/data/moderation';

describe('toWrittenModerationFilters', () => {
  it('maps UI filters for pending without publish status', () => {
    const result = toWrittenModerationFilters(
      {
        ...EMPTY_MODERATION_FILTERS,
        title: 'Hello',
        dateFrom: '2026-07-01',
        publishStatus: '1',
      },
      'pending',
    );
    expect(result.title).toBe('Hello');
    expect(result.datePosted).toBe('2026-07-01');
    expect(result.status).toBeUndefined();
  });

  it('includes publish status for approved mode', () => {
    const result = toWrittenModerationFilters(
      { ...EMPTY_MODERATION_FILTERS, publishStatus: '1' },
      'approved',
    );
    expect(result.status).toBe('1');
  });
});
