import {
  formatMasterName,
  type MasterDistrict,
  type MasterState,
} from '@/lib/api/states-districts';
import { parseMasterId } from '@/lib/mappers/location-context';
import { firstNonEmpty } from '@/lib/strings';
import type { BlogApiItem } from '@/types/blog';

function masterStateName(
  states: MasterState[] | undefined,
  stateId: number,
): string {
  if (!states?.length) return '';
  const match = states.find((state) => state.id === stateId);
  return match?.name ? formatMasterName(match.name) : '';
}

function masterDistrictName(
  districts: MasterDistrict[] | undefined,
  districtId: number,
): string {
  if (!districts?.length) return '';
  const match = districts.find((district) => district.id === districtId);
  return match?.name ? formatMasterName(match.name) : '';
}

function formatApiLocationLabel(value?: string): string {
  const trimmed = value?.trim() ?? '';
  if (!trimmed || trimmed === '—' || trimmed === '-') return '';
  return formatMasterName(trimmed);
}

/**
 * Resolve blog state/district for moderation tables and review detail.
 *
 * Prefers CDN master ids (`author_state_id` / `author_city_id`) when they
 * resolve. `fetch-blog-details` often returns `state` / `district` (or
 * `author_state` / `author_district`) without those ids — use those labels
 * next. Never invents location from `author_address` or `author_city`.
 */
export function resolveBlogLocation(
  item: BlogApiItem,
  states?: MasterState[],
  districts?: MasterDistrict[],
): { state: string; district: string } {
  const stateId = parseMasterId(item.author_state_id);
  const cityId = parseMasterId(item.author_city_id);

  const state = firstNonEmpty(
    stateId != null ? masterStateName(states, stateId) : '',
    formatApiLocationLabel(item.state),
    formatApiLocationLabel(item.author_state),
  );
  const district = firstNonEmpty(
    cityId != null ? masterDistrictName(districts, cityId) : '',
    formatApiLocationLabel(item.district),
    formatApiLocationLabel(item.author_district),
  );

  return {
    state: state || '—',
    district: district || '—',
  };
}
