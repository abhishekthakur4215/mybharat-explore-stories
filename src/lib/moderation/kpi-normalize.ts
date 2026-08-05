import type {
  ModerationKpiCounts,
  ModerationKpiWeekCounts,
} from '@/types/moderation';

export const EMPTY_MODERATION_KPI_WEEK: ModerationKpiWeekCounts = {
  pending: 0,
  approved: 0,
  rejected: 0,
};

export const EMPTY_MODERATION_KPI: ModerationKpiCounts = {
  ...EMPTY_MODERATION_KPI_WEEK,
  this_week: { ...EMPTY_MODERATION_KPI_WEEK },
};

function normalizeWeekCounts(raw: unknown): ModerationKpiWeekCounts {
  if (!raw || typeof raw !== 'object') {
    return { ...EMPTY_MODERATION_KPI_WEEK };
  }
  const record = raw as Record<string, unknown>;
  return {
    pending: Math.max(0, Math.floor(Number(record.pending) || 0)),
    approved: Math.max(0, Math.floor(Number(record.approved) || 0)),
    rejected: Math.max(0, Math.floor(Number(record.rejected) || 0)),
  };
}

/** Parse KPI `data` from blog/article moderation KPI endpoints. */
export function normalizeModerationKpiData(raw: unknown): ModerationKpiCounts {
  if (!raw || typeof raw !== 'object') {
    return { ...EMPTY_MODERATION_KPI, this_week: { ...EMPTY_MODERATION_KPI_WEEK } };
  }
  const record = raw as Record<string, unknown>;
  return {
    pending: Math.max(0, Math.floor(Number(record.pending) || 0)),
    approved: Math.max(0, Math.floor(Number(record.approved) || 0)),
    rejected: Math.max(0, Math.floor(Number(record.rejected) || 0)),
    this_week: normalizeWeekCounts(record.this_week),
  };
}

/** Extract `data` from `{ status_code, data }` KPI envelopes. */
export function normalizeModerationKpiEnvelope(
  json: unknown,
): ModerationKpiCounts {
  if (!json || typeof json !== 'object') {
    return { ...EMPTY_MODERATION_KPI, this_week: { ...EMPTY_MODERATION_KPI_WEEK } };
  }
  const record = json as Record<string, unknown>;
  const statusCode = String(record.status_code ?? '200');
  if (statusCode !== '200') {
    const message =
      typeof record.message === 'string' && record.message.trim()
        ? record.message.trim()
        : 'Failed to fetch moderation KPI';
    throw new Error(message);
  }
  return normalizeModerationKpiData(record.data);
}
