import type {
  ModerationFiltersState,
  ModerationSubmissionRow,
  ModerationTabId,
} from '@/types/moderation';

export type ModerationFilterSection =
  | 'state'
  | 'district'
  | 'userType'
  | 'userName'
  | 'mbpId'
  | 'dateRange';

export function matchesModerationTab(
  row: ModerationSubmissionRow,
  tab: ModerationTabId,
): boolean {
  if (tab === 'all') return true;
  if (tab === 'article') return row.contentType === 'article';
  if (tab === 'written') return row.contentType === 'written';
  if (tab === 'reels') return row.contentType === 'reel';
  return row.contentType === tab;
}

/** Compare calendar days only (avoids timezone edge cases on `type="date"`). */
function toDayStamp(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;

  // Prefer YYYY-MM-DD from date inputs / ISO prefixes.
  const isoDay = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoDay) {
    return Date.UTC(
      Number(isoDay[1]),
      Number(isoDay[2]) - 1,
      Number(isoDay[3]),
    );
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return Date.UTC(
    parsed.getFullYear(),
    parsed.getMonth(),
    parsed.getDate(),
  );
}

function resolveRowDay(row: ModerationSubmissionRow): number | null {
  if (row.dateIso) {
    const fromIso = toDayStamp(row.dateIso);
    if (fromIso !== null) return fromIso;
  }
  if (row.dateLabel && row.dateLabel !== '—') {
    return toDayStamp(row.dateLabel);
  }
  return null;
}

function normalizeFilterLabel(value: string): string {
  return value.trim().toLowerCase();
}

function matchesAnyLabel(value: string | undefined, selected: string[]): boolean {
  const needle = normalizeFilterLabel(value ?? '');
  return selected.some((item) => normalizeFilterLabel(item) === needle);
}

export function matchesModerationFilters(
  row: ModerationSubmissionRow,
  filters: ModerationFiltersState,
): boolean {
  if (filters.states.length > 0 && !matchesAnyLabel(row.state, filters.states)) {
    return false;
  }
  if (
    filters.districts.length > 0 &&
    !matchesAnyLabel(row.district, filters.districts)
  ) {
    return false;
  }
  if (
    filters.userTypes.length > 0 &&
    !filters.userTypes.includes(row.userType)
  ) {
    return false;
  }

  if (filters.dateFrom || filters.dateTo) {
    const rowDay = resolveRowDay(row);
    // No usable date → exclude when a date filter is active.
    if (rowDay === null) return false;

    if (filters.dateFrom) {
      const fromDay = toDayStamp(filters.dateFrom);
      if (fromDay !== null && rowDay < fromDay) return false;
    }
    if (filters.dateTo) {
      const toDay = toDayStamp(filters.dateTo);
      if (toDay !== null && rowDay > toDay) return false;
    }
  }

  const userName = filters.userName.trim();
  if (userName) {
    const needle = userName.toLowerCase();
    if (!row.submittedBy.toLowerCase().includes(needle)) return false;
  }

  return true;
}

export function countModerationFilterSelections(
  filters: ModerationFiltersState,
): number {
  const sections = countModerationFilterSections(filters);
  // User Type is hidden in the Filters UI — do not count it in the badge.
  return (
    (sections.state > 0 ? 1 : 0) +
    (sections.district > 0 ? 1 : 0) +
    (sections.userName > 0 ? 1 : 0) +
    (sections.mbpId > 0 ? 1 : 0) +
    (sections.dateRange > 0 ? 1 : 0)
  );
}

export function countModerationFilterSections(
  filters: ModerationFiltersState,
): Record<ModerationFilterSection, number> {
  return {
    state: filters.states.length,
    district: filters.districts.length,
    userType: filters.userTypes.length,
    userName: filters.userName.trim() ? 1 : 0,
    mbpId: filters.mbpId.trim() ? 1 : 0,
    dateRange: filters.dateFrom || filters.dateTo ? 1 : 0,
  };
}
