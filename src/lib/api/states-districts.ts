import { COMMON_CDN_BASE_URL } from '@/constants/constants';
import { fetchWithTimeout } from '@/lib/fetch-with-timeout';

/** Relative paths — host comes from `COMMON_CDN_BASE_URL` (beta → prod via env). */
export const STATES_MASTER_PATH =
  '/master/states_districts_master/states.json';

export function districtsMasterPath(stateId: number | string): string {
  return `/master/states_districts_master/states/${stateId}/districts.json`;
}

export type MasterState = {
  id: number;
  name: string;
  lgdcode: number;
};

export type MasterDistrict = {
  id: number;
  name: string;
  state_id: number;
  lgdcode: number;
};

/** CDN names are UPPERCASE; title-case for UI labels. */
export function formatMasterName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/\b([a-z])/g, (char) => char.toUpperCase());
}

function statesMasterUrl(): string {
  return `${COMMON_CDN_BASE_URL}${STATES_MASTER_PATH}`;
}

function districtsMasterUrl(stateId: number | string): string {
  return `${COMMON_CDN_BASE_URL}${districtsMasterPath(stateId)}`;
}

let statesPromise: Promise<MasterState[]> | null = null;
const districtsPromises = new Map<number, Promise<MasterDistrict[]>>();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseStates(payload: unknown): MasterState[] {
  if (!Array.isArray(payload)) return [];
  return payload
    .filter(isRecord)
    .map((item) => ({
      id: Number(item.id),
      name: String(item.name ?? ''),
      lgdcode: Number(item.lgdcode),
    }))
    .filter((item) => Number.isFinite(item.id) && item.name.trim().length > 0)
    .sort((a, b) => a.name.localeCompare(b.name));
}

function parseDistricts(payload: unknown): MasterDistrict[] {
  if (!Array.isArray(payload)) return [];
  return payload
    .filter(isRecord)
    .map((item) => ({
      id: Number(item.id),
      name: String(item.name ?? ''),
      state_id: Number(item.state_id),
      lgdcode: Number(item.lgdcode),
    }))
    .filter((item) => Number.isFinite(item.id) && item.name.trim().length > 0)
    .sort((a, b) => a.name.localeCompare(b.name));
}

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetchWithTimeout(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'force-cache',
  });
  if (!response.ok) {
    throw new Error(`CDN request failed (${response.status}): ${url}`);
  }
  return response.json();
}

/** Cached fetch of all states from the platform CDN master. */
export function fetchMasterStates(): Promise<MasterState[]> {
  if (!statesPromise) {
    statesPromise = fetchJson(statesMasterUrl())
      .then(parseStates)
      .catch((error) => {
        statesPromise = null;
        throw error;
      });
  }
  return statesPromise;
}

/** Cached fetch of districts for one state id. */
export function fetchMasterDistricts(
  stateId: number,
): Promise<MasterDistrict[]> {
  const cached = districtsPromises.get(stateId);
  if (cached) return cached;

  const promise = fetchJson(districtsMasterUrl(stateId))
    .then(parseDistricts)
    .catch((error) => {
      districtsPromises.delete(stateId);
      throw error;
    });

  districtsPromises.set(stateId, promise);
  return promise;
}

/** Fetch districts for many states; results are concatenated (deduped by id). */
export async function fetchMasterDistrictsForStates(
  stateIds: number[],
): Promise<MasterDistrict[]> {
  const uniqueIds = Array.from(new Set(stateIds.filter(Number.isFinite)));
  if (uniqueIds.length === 0) return [];

  const batches = await Promise.all(
    uniqueIds.map((id) => fetchMasterDistricts(id)),
  );

  const byId = new Map<number, MasterDistrict>();
  for (const batch of batches) {
    for (const district of batch) {
      byId.set(district.id, district);
    }
  }

  return Array.from(byId.values()).sort((a, b) =>
    a.name.localeCompare(b.name),
  );
}

/** Test helper — clears in-memory CDN caches. */
export function clearStatesDistrictsCache(): void {
  statesPromise = null;
  districtsPromises.clear();
}
