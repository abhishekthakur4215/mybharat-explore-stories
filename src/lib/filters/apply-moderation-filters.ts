import type {
  ModerationFiltersState,
  ModerationSubmissionRow,
  ModerationTabId,
} from '@/types/moderation';

export type ModerationFilterSection =
  | 'state'
  | 'district'
  | 'userType'
  | 'dateRange';

export function matchesModerationTab(
  row: ModerationSubmissionRow,
  tab: ModerationTabId,
): boolean {
  if (tab === 'all') return true;
  // Articles are written content from the Articles API — show under Written Stories.
  if (tab === 'written') {
    return row.contentType === 'written' || row.contentType === 'article';
  }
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

export function matchesModerationFilters(
  row: ModerationSubmissionRow,
  filters: ModerationFiltersState,
): boolean {
  // State / District / User Type hidden in UI for now — still honored if set.
  if (filters.states.length > 0 && !filters.states.includes(row.state)) {
    return false;
  }
  if (
    filters.districts.length > 0 &&
    !filters.districts.includes(row.district)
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

  return true;
}

export function countModerationFilterSelections(
  filters: ModerationFiltersState,
): number {
  // Only Date Range is active in the UI for now.
  return filters.dateFrom || filters.dateTo ? 1 : 0;
}

export function countModerationFilterSections(
  filters: ModerationFiltersState,
): Record<ModerationFilterSection, number> {
  return {
    state: filters.states.length,
    district: filters.districts.length,
    userType: filters.userTypes.length,
    dateRange: filters.dateFrom || filters.dateTo ? 1 : 0,
  };
}
