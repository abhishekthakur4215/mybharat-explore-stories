/**
 * Config for the Success Stories featured-placement microservice.
 * Placement only — titles/media come from blog/podcast services.
 */
import { FEATURED_API_BASE_URL as SHARED_FEATURED_API_BASE_URL } from '@/constants/constants';

export const FEATURED_API_BASE =
  SHARED_FEATURED_API_BASE_URL || 'http://localhost:8000/api/v1';

/** Single reorder/create bucket for Featured Youth Stories. */
export const FEATURED_DEFAULT_CATEGORY = 'youth';

/** Active featured cap per content_type (article | blog | podcast). */
export const FEATURED_ACTIVE_LIMIT_PER_TYPE = 3;

export const FEATURED_REVALIDATE_SECONDS = Number(
  process.env.FEATURED_REVALIDATE_SECONDS ?? 60,
);

export function isFeaturedApiConfigured(): boolean {
  return Boolean(FEATURED_API_BASE);
}

/** Join featured API base with a path (e.g. `/admin/featured`). */
export function buildFeaturedUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${FEATURED_API_BASE}${normalized}`;
}

/** YYYY-MM-DD in local calendar. */
export function toFeaturedDateString(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** from_date = today; to_date = today + visibleDays. */
export function featuredDateRangeFromVisibleDays(visibleDays: number): {
  from_date: string;
  to_date: string;
} {
  const days = Math.max(1, Math.min(365, Math.floor(visibleDays) || 30));
  const from = new Date();
  const to = new Date(from);
  to.setDate(to.getDate() + days);
  return {
    from_date: toFeaturedDateString(from),
    to_date: toFeaturedDateString(to),
  };
}
