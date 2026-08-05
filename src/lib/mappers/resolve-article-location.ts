import {
  formatMasterName,
  type MasterDistrict,
  type MasterState,
} from '@/lib/api/states-districts';
import { firstNonEmpty } from '@/lib/strings';
import type { ArticleApiItem } from '@/types/articles';

function masterStateName(
  states: MasterState[] | undefined,
  stateId?: number,
): string {
  if (!states?.length || stateId == null || !Number.isFinite(stateId)) {
    return '';
  }
  const match = states.find((state) => state.id === stateId);
  return match?.name ? formatMasterName(match.name) : '';
}

function masterDistrictName(
  districts: MasterDistrict[] | undefined,
  districtId?: number,
): string {
  if (!districts?.length || districtId == null || !Number.isFinite(districtId)) {
    return '';
  }
  const match = districts.find((district) => district.id === districtId);
  return match?.name ? formatMasterName(match.name) : '';
}

/** Resolve article state/district labels from API strings or CDN master ids. */
export function resolveArticleLocation(
  item: ArticleApiItem,
  states?: MasterState[],
  districts?: MasterDistrict[],
): { state: string; district: string } {
  const stateRaw = firstNonEmpty(
    item.author_state,
    masterStateName(states, item.author_state_id),
  );
  const districtRaw = firstNonEmpty(
    item.author_district,
    masterDistrictName(districts, item.author_district_id),
  );

  return {
    // Match filter / create-story labels (title case from CDN master).
    state: stateRaw ? formatMasterName(stateRaw) : '—',
    district: districtRaw ? formatMasterName(districtRaw) : '—',
  };
}
