import {
  applyApprovedDecisions,
  applyPendingDecisions,
  clearModerationDecisions,
  readModerationDecisions,
  writeModerationDecisions,
  type ModerationDecisionsMap,
} from '@/lib/moderation/decisions-storage';
import {
  sampleApprovedRow,
  samplePendingRow,
} from '@/fixtures/moderation';

describe('moderation decisions storage', () => {
  it('reads empty map by default', () => {
    expect(readModerationDecisions()).toEqual({});
  });

  it('writes and reads decisions', () => {
    const map: ModerationDecisionsMap = {
      [samplePendingRow.id]: {
        status: 'approved',
        decidedAt: '2026-07-17T10:00:00.000Z',
        row: samplePendingRow,
      },
    };
    writeModerationDecisions(map);
    expect(readModerationDecisions()[samplePendingRow.id]?.status).toBe(
      'approved',
    );
  });

  it('clears decisions including legacy key', () => {
    writeModerationDecisions({
      a: {
        status: 'rejected',
        decidedAt: '2026-07-17T10:00:00.000Z',
        row: samplePendingRow,
      },
    });
    localStorage.setItem('ss-moderation-decisions-v1', '{}');
    clearModerationDecisions();
    expect(readModerationDecisions()).toEqual({});
    expect(localStorage.getItem('ss-moderation-decisions-v1')).toBeNull();
  });

  it('filters pending decisions', () => {
    const decisions: ModerationDecisionsMap = {
      [samplePendingRow.id]: {
        status: 'approved',
        decidedAt: '2026-07-17T10:00:00.000Z',
        row: samplePendingRow,
      },
    };
    expect(
      applyPendingDecisions([samplePendingRow, sampleApprovedRow], decisions),
    ).toEqual([sampleApprovedRow]);
  });

  it('merges local approvals into approved list', () => {
    const localOnly = {
      ...samplePendingRow,
      id: 'podcast-9',
      contentType: 'podcast' as const,
    };
    const decisions: ModerationDecisionsMap = {
      [localOnly.id]: {
        status: 'approved',
        decidedAt: '2026-07-17T10:00:00.000Z',
        row: localOnly,
      },
    };
    const merged = applyApprovedDecisions([sampleApprovedRow], decisions);
    expect(merged.some((row) => row.id === localOnly.id)).toBe(true);
    expect(merged.find((row) => row.id === localOnly.id)?.published).toBe(true);
  });

  it('returns empty on invalid JSON', () => {
    localStorage.setItem('ss-moderation-decisions-v2', '{bad');
    expect(readModerationDecisions()).toEqual({});
  });
});
