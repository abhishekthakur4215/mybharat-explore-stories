import {
  formatMasterName,
  type MasterDistrict,
  type MasterState,
} from '@/lib/api/states-districts';
import { parseMasterId } from '@/lib/mappers/location-context';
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

/**
 * Resolve blog state/district for moderation tables.
 *
 * Uses only CDN master ids (`author_state_id` / `author_city_id`).
 * When ids are missing or `0`, returns empty (`—`) — never invents
 * location from `author_address` or free-text city fields.
 */
export function resolveBlogLocation(
  item: BlogApiItem,
  states?: MasterState[],
  districts?: MasterDistrict[],
): { state: string; district: string } {
  const stateId = parseMasterId(item.author_state_id);
  const cityId = parseMasterId(item.author_city_id);

  const state =
    stateId != null ? masterStateName(states, stateId) : '';
  const district =
    cityId != null ? masterDistrictName(districts, cityId) : '';

  return {
    state: state || '—',
    district: district || '—',
  };
}
