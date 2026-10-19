import { EARLIEST_FILTER_DATE, resolveDateRangeFilter } from './date-range';

jest.mock('@/lib/datetime/ist', () => ({
  todayIstIsoDate: () => '2026-10-19',
}));

describe('resolveDateRangeFilter', () => {
  it('defaults to_date to today when only From is provided', () => {
    expect(resolveDateRangeFilter('2026-10-01', '')).toEqual({
      from_date: '2026-10-01',
      to_date: '2026-10-19',
    });
  });

  it('keeps both dates when both are provided', () => {
    expect(resolveDateRangeFilter('2026-10-01', '2026-10-10')).toEqual({
      from_date: '2026-10-01',
      to_date: '2026-10-10',
    });
  });

  it('returns no date fields when neither is provided', () => {
    expect(resolveDateRangeFilter('', '')).toEqual({});
    expect(resolveDateRangeFilter(undefined, undefined)).toEqual({});
  });

  it('defaults from_date to the earliest floor when only To is provided', () => {
    expect(resolveDateRangeFilter('', '2026-10-10')).toEqual({
      from_date: EARLIEST_FILTER_DATE,
      to_date: '2026-10-10',
    });
  });

  it('trims surrounding whitespace', () => {
    expect(resolveDateRangeFilter('  2026-10-01  ', '  ')).toEqual({
      from_date: '2026-10-01',
      to_date: '2026-10-19',
    });
  });
});
