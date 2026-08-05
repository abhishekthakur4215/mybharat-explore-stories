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

const STATES_SESSION_KEY = 'mb_master_states_v1';
const DISTRICTS_SESSION_PREFIX = 'mb_master_districts_v1_';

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

function canUseSessionStorage(): boolean {
  return typeof window !== 'undefined' && typeof sessionStorage !== 'undefined';
}

function readSessionJson<T>(key: string): T | null {
  if (!canUseSessionStorage()) return null;
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeSessionJson(key: string, value: unknown): void {
  if (!canUseSessionStorage()) return;
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Quota / private mode — memory cache still applies.
  }
}

function removeSessionKey(key: string): void {
  if (!canUseSessionStorage()) return;
  try {
    sessionStorage.removeItem(key);
  } catch {
    // ignore
  }
}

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

/**
 * Cached fetch of all states from the platform CDN master.
 * Survives remounts via module memory + sessionStorage (browser).
 */
export function fetchMasterStates(): Promise<MasterState[]> {
  if (!statesPromise) {
    const fromSession = readSessionJson<MasterState[]>(STATES_SESSION_KEY);
    if (fromSession?.length) {
      statesPromise = Promise.resolve(fromSession);
      return statesPromise;
    }

    statesPromise = fetchJson(statesMasterUrl())
      .then((payload) => {
        const parsed = parseStates(payload);
        writeSessionJson(STATES_SESSION_KEY, parsed);
        return parsed;
      })
      .catch((error) => {
        statesPromise = null;
        throw error;
      });
  }
  return statesPromise;
}

/**
 * Cached fetch of districts for one state id.
 * Soft-fails to [] on CDN errors and keeps that result cached so 403s
 * are not retried for the rest of the session.
 */
export function fetchMasterDistricts(
  stateId: number,
): Promise<MasterDistrict[]> {
  if (!Number.isFinite(stateId) || stateId <= 0) {
    return Promise.resolve([]);
  }

  const cached = districtsPromises.get(stateId);
  if (cached) return cached;

  const sessionKey = `${DISTRICTS_SESSION_PREFIX}${stateId}`;
  const fromSession = readSessionJson<MasterDistrict[]>(sessionKey);
  if (fromSession) {
    const promise = Promise.resolve(fromSession);
    districtsPromises.set(stateId, promise);
    return promise;
  }

  const promise = fetchJson(districtsMasterUrl(stateId))
    .then((payload) => {
      const parsed = parseDistricts(payload);
      writeSessionJson(sessionKey, parsed);
      return parsed;
    })
    .catch(() => {
      // Cache empty so invalid state ids (403/404) are not re-requested.
      writeSessionJson(sessionKey, []);
      return [] as MasterDistrict[];
    });

  districtsPromises.set(stateId, promise);
  return promise;
}

/**
 * Fetch districts for many states; results are concatenated (deduped by id).
 * Only positive finite ids are requested; each id is fetched at most once
 * per session (memory + sessionStorage).
 */
export async function fetchMasterDistrictsForStates(
  stateIds: number[],
): Promise<MasterDistrict[]> {
  const uniqueIds = Array.from(
    new Set(
      stateIds.filter(
        (id): id is number => Number.isFinite(id) && id > 0,
      ),
    ),
  );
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

/** Test helper — clears in-memory + session CDN caches. */
export function clearStatesDistrictsCache(): void {
  statesPromise = null;
  districtsPromises.clear();
  if (!canUseSessionStorage()) return;
  try {
    removeSessionKey(STATES_SESSION_KEY);
    const keys: string[] = [];
    for (let i = 0; i < sessionStorage.length; i += 1) {
      const key = sessionStorage.key(i);
      if (key?.startsWith(DISTRICTS_SESSION_PREFIX)) keys.push(key);
    }
    for (const key of keys) removeSessionKey(key);
  } catch {
    // ignore
  }
}
