import {
  formatIstAdminDate,
  formatIstAdminDateOnly,
  formatIstAdminDateTime,
  nowIstIsoString,
  parseIstTimestampMs,
  todayIstIsoDate,
} from './ist';

describe('IST datetime helpers', () => {
  it('formats now as +05:30 ISO string', () => {
    const iso = nowIstIsoString(new Date('2026-08-13T08:16:30.483Z'));
    expect(iso).toBe('2026-08-13T13:46:30.483+05:30');
  });

  it('uses IST calendar for todayIstIsoDate', () => {
    // 2026-08-12 22:00 UTC = 2026-08-13 03:30 IST
    expect(todayIstIsoDate(new Date('2026-08-12T22:00:00.000Z'))).toBe(
      '2026-08-13',
    );
  });

  it('parses +05:30 timestamps for sorting', () => {
    expect(parseIstTimestampMs('2026-08-13T13:46:30.483+05:30')).toBe(
      Date.parse('2026-08-13T08:16:30.483Z'),
    );
  });

  it('formats admin datetime in IST wall clock', () => {
    expect(
      formatIstAdminDateTime('2026-08-13T13:46:30.483+05:30'),
    ).toMatch(/13\/08\/26/);
    expect(
      formatIstAdminDateTime('2026-08-13T13:46:30.483+05:30'),
    ).toMatch(/13:46/);
  });

  it('formats admin date in IST', () => {
    expect(formatIstAdminDate('2026-08-13T13:46:30.483+05:30')).toMatch(
      /13 Aug/,
    );
  });

  it('formats admin date-only in IST without time', () => {
    expect(
      formatIstAdminDateOnly('2026-08-13T13:46:30.483+05:30'),
    ).toMatch(/13\/08\/2026/);
    expect(
      formatIstAdminDateOnly('2026-08-13T13:46:30.483+05:30'),
    ).not.toMatch(/13:46/);
  });
});
