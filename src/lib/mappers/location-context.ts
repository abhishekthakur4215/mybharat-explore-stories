import {
  fetchMasterDistrictsForStates,
  fetchMasterStates,
  type MasterDistrict,
  type MasterState,
} from '@/lib/api/states-districts';
import { firstNonEmpty } from '@/lib/strings';

export type LocationContext = {
  states: MasterState[];
  districts: MasterDistrict[];
};

export type LocationLookupItem = {
  stateName?: string | null;
  districtName?: string | null;
  stateId?: number | string | null;
  districtId?: number | string | null;
};

export type LoadLocationContextOptions = {
  /**
   * When true, always fetch CDN masters whenever ids are present
   * (ignore free-text labels). Used for blogs where city/address is unreliable.
   */
  preferMasterIds?: boolean;
};

/** Parse numeric master ids that may arrive as strings from WP/blog APIs. */
export function parseMasterId(
  value?: number | string | null,
): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return Math.trunc(value);
  }
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed) && parsed > 0) return Math.trunc(parsed);
  }
  return undefined;
}

function locationNameKey(value: string): string {
  return value.trim().toLowerCase();
}

/** Match CDN master row by API free-text name (case-insensitive). */
export function resolveStateIdByName(
  states: MasterState[],
  name: string,
): number | undefined {
  const key = locationNameKey(name);
  if (!key) return undefined;
  for (const state of states) {
    if (locationNameKey(state.name) === key) return state.id;
  }
  return undefined;
}

export function resolveDistrictIdByName(
  districts: MasterDistrict[],
  name: string,
): number | undefined {
  const key = locationNameKey(name);
  if (!key) return undefined;
  for (const district of districts) {
    if (locationNameKey(district.name) === key) return district.id;
  }
  return undefined;
}

/** True when CDN master lookup is required to fill missing labels. */
export function itemNeedsMasterLocationLookup(
  item: LocationLookupItem,
  options?: LoadLocationContextOptions,
): boolean {
  const stateId = parseMasterId(item.stateId);
  const districtId = parseMasterId(item.districtId);

  if (options?.preferMasterIds) {
    return (
      (stateId != null && stateId > 0) || (districtId != null && districtId > 0)
    );
  }

  const hasState = Boolean(firstNonEmpty(item.stateName));
  const hasDistrict = Boolean(firstNonEmpty(item.districtName));
  if (hasState && hasDistrict) return false;

  return (
    (!hasState && stateId != null && stateId > 0) ||
    (!hasDistrict && districtId != null && districtId > 0)
  );
}

/**
 * Load states/districts master data only when ids need resolving.
 * States + districts are cached in `states-districts` for the session.
 */
export async function loadLocationContext(
  items: LocationLookupItem[],
  options?: LoadLocationContextOptions,
): Promise<LocationContext> {
  if (!items.some((item) => itemNeedsMasterLocationLookup(item, options))) {
    return { states: [], districts: [] };
  }

  const stateIds = Array.from(
    new Set(
      items
        .map((item) => parseMasterId(item.stateId))
        .filter((id): id is number => id != null && id > 0),
    ),
  );

  // Load states first so we only request districts.json for known state ids.
  const states = await fetchMasterStates().catch(() => [] as MasterState[]);
  const knownStateIds = new Set(states.map((state) => state.id));
  const validStateIds = stateIds.filter((id) => knownStateIds.has(id));

  const districts = await fetchMasterDistrictsForStates(validStateIds);

  return { states, districts };
}
