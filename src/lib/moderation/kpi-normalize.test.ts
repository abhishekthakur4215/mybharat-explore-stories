import {
  EMPTY_MODERATION_KPI,
  normalizeModerationKpiData,
  normalizeModerationKpiEnvelope,
} from './kpi-normalize';

describe('moderation KPI normalization', () => {
  it.each([null, undefined, 'invalid', 2, []])(
    'returns independent zero counts for non-record input %p',
    (input) => {
      const result = normalizeModerationKpiData(input);
      expect(result).toEqual(EMPTY_MODERATION_KPI);
      expect(result.this_week).not.toBe(EMPTY_MODERATION_KPI.this_week);
    },
  );

  it('floors positive counts and clamps negative or malformed values', () => {
    expect(
      normalizeModerationKpiData({
        pending: '3.9',
        approved: -4,
        rejected: 'not-a-number',
        this_week: { pending: 2.8, approved: -1, rejected: null },
      }),
    ).toEqual({
      pending: 3,
      approved: 0,
      rejected: 0,
      this_week: { pending: 2, approved: 0, rejected: 0 },
    });
  });

  it('accepts a successful envelope and defaults absent data', () => {
    expect(
      normalizeModerationKpiEnvelope({
        status_code: 200,
        data: { approved: 5 },
      }),
    ).toEqual({
      pending: 0,
      approved: 5,
      rejected: 0,
      this_week: { pending: 0, approved: 0, rejected: 0 },
    });
    expect(normalizeModerationKpiEnvelope({})).toEqual(EMPTY_MODERATION_KPI);
  });

  it('throws the upstream message or a stable fallback for failed envelopes', () => {
    expect(() =>
      normalizeModerationKpiEnvelope({
        status_code: 503,
        message: ' KPI unavailable ',
      }),
    ).toThrow('KPI unavailable');
    expect(() =>
      normalizeModerationKpiEnvelope({ status_code: '500' }),
    ).toThrow('Failed to fetch moderation KPI');
  });
});
