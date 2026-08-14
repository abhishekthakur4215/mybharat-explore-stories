/** India Standard Time — used for all Success Stories date send/display. */
export const IST_TIMEZONE = 'Asia/Kolkata';

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function pad(n: number, len = 2): string {
  return String(n).padStart(len, '0');
}

/**
 * Current instant as ISO-8601 with +05:30 (matches articles API / RMQ payloads).
 * Example: `2026-08-13T13:46:30.483+05:30`
 */
export function nowIstIsoString(now = new Date()): string {
  const d = new Date(now.getTime() + IST_OFFSET_MS);
  return (
    `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}` +
    `T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}.${pad(d.getUTCMilliseconds(), 3)}+05:30`
  );
}

/** Calendar date (YYYY-MM-DD) in IST — for `posted_date` and similar fields. */
export function todayIstIsoDate(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/** Parse API / form timestamps to epoch ms; supports +05:30 and Z suffixes. */
export function parseIstTimestampMs(raw?: string | null): number {
  if (!raw?.trim()) return 0;
  const value = raw.trim();
  const parsed = new Date(value);
  if (!Number.isNaN(parsed.getTime())) return parsed.getTime();
  if (/^\d{4}-\d{2}-\d{2}/.test(value)) {
    const day = new Date(`${value.slice(0, 10)}T12:00:00+05:30`);
    if (!Number.isNaN(day.getTime())) return day.getTime();
  }
  return 0;
}

/** Long date label in IST (e.g. "13 August 2026"). */
export function formatIstDate(iso?: string | null): string {
  if (!iso?.trim()) return '—';
  const ms = parseIstTimestampMs(iso);
  if (!ms) return iso.trim();
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIMEZONE,
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(ms));
}

/** Short date for admin tables in IST (e.g. "13 Aug"). */
export function formatIstAdminDate(iso?: string | null): string {
  if (!iso?.trim()) return '—';
  const ms = parseIstTimestampMs(iso);
  if (!ms) return iso.trim();
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: IST_TIMEZONE,
    day: 'numeric',
    month: 'short',
  }).format(new Date(ms));
}

/** Admin date in IST without time (e.g. "13/08/2026"). */
export function formatIstAdminDateOnly(iso?: string | null): string {
  if (!iso?.trim()) return '—';
  const ms = parseIstTimestampMs(iso);
  if (!ms) return iso.trim();
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: IST_TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(ms));
}

/** Admin datetime in IST (e.g. "13/08/26, 13:46"). */
export function formatIstAdminDateTime(iso?: string | null): string {
  if (!iso?.trim()) return '—';
  const ms = parseIstTimestampMs(iso);
  if (!ms) return iso.trim();
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: IST_TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(ms));
}

/** Prefer published → created → posted timestamps from article list/get payloads. */
export function resolveArticleDateRaw(item: {
  publishedAt?: string | null;
  created_at?: string;
  createdAt?: string;
  posted_date?: string;
  updated_at?: string;
  updatedAt?: string;
}): string | undefined {
  return (
    item.publishedAt?.trim() ||
    item.created_at?.trim() ||
    item.createdAt?.trim() ||
    item.posted_date?.trim() ||
    item.updated_at?.trim() ||
    item.updatedAt?.trim() ||
    undefined
  );
}
