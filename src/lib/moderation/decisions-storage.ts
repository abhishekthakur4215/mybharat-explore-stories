import type { ModerationSubmissionRow } from '@/types/moderation';

/** Bumped to clear mock/local decisions from earlier CDN + podcast seeds. */
export const MODERATION_DECISIONS_STORAGE_KEY = 'ss-moderation-decisions-v2';

export function clearModerationDecisions(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(MODERATION_DECISIONS_STORAGE_KEY);
    window.localStorage.removeItem('ss-moderation-decisions-v1');
  } catch {
    // ignore
  }
}

export type ModerationDecisionStatus = 'approved' | 'rejected';

export type ModerationDecision = {
  status: ModerationDecisionStatus;
  decidedAt: string;
  /** Snapshot so Approved table can show items moved from Pending. */
  row: ModerationSubmissionRow;
};

export type ModerationDecisionsMap = Record<string, ModerationDecision>;

export function readModerationDecisions(): ModerationDecisionsMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(MODERATION_DECISIONS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as ModerationDecisionsMap;
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed;
  } catch {
    return {};
  }
}

export function writeModerationDecisions(map: ModerationDecisionsMap): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      MODERATION_DECISIONS_STORAGE_KEY,
      JSON.stringify(map),
    );
  } catch {
    // Ignore quota / private-mode failures; in-memory state still works.
  }
}

export function applyPendingDecisions(
  rows: ModerationSubmissionRow[],
  decisions: ModerationDecisionsMap,
): ModerationSubmissionRow[] {
  return rows.filter((row) => {
    const status = decisions[row.id]?.status;
    return status !== 'approved' && status !== 'rejected';
  });
}

/**
 * Approved table: WP `fetch-blog-list` rows (status 0/1) plus any local-only
 * approvals (e.g. podcast) that are not yet on the server list.
 */
export function applyApprovedDecisions(
  rows: ModerationSubmissionRow[],
  decisions: ModerationDecisionsMap,
): ModerationSubmissionRow[] {
  const fromApi = rows.map((row) => ({
    ...row,
    queue: 'approved' as const,
  }));

  const apiIds = new Set(fromApi.map((row) => row.id));

  const fromLocal = Object.values(decisions)
    .filter((decision) => decision.status === 'approved')
    .filter((decision) => !apiIds.has(decision.row.id))
    .map((decision) => ({
      ...decision.row,
      queue: 'approved' as const,
      published: true,
      dateLabel: formatApprovedOn(decision.decidedAt, decision.row.dateLabel),
    }));

  return [...fromApi, ...fromLocal].sort((a, b) => {
    const aTime = a.dateIso ? new Date(a.dateIso).getTime() : 0;
    const bTime = b.dateIso ? new Date(b.dateIso).getTime() : 0;
    return bTime - aTime;
  });
}

function formatApprovedOn(iso: string, fallback: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return fallback;
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}
