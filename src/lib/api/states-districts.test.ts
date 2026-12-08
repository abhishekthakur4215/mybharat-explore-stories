import {
  clearStatesDistrictsCache,
  districtsMasterPath,
  fetchMasterDistricts,
  fetchMasterDistrictsForStates,
  fetchMasterStates,
  formatMasterName,
  STATES_MASTER_PATH,
} from '@/lib/api/states-districts';
import { COMMON_CDN_BASE_URL } from '@/constants/constants';

describe('states-districts CDN helpers', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    clearStatesDistrictsCache();
    global.fetch = originalFetch;
  });

  it('builds master paths relative to CDN base', () => {
    expect(STATES_MASTER_PATH).toBe(
      '/master/states_districts_master/states.json',
    );
    expect(districtsMasterPath(1)).toBe(
      '/master/states_districts_master/states/1/districts.json',
    );
    expect(`${COMMON_CDN_BASE_URL}${districtsMasterPath(27)}`).toMatch(
      /\/master\/states_districts_master\/states\/27\/districts\.json$/,
    );
  });

  it('title-cases CDN master names for display', () => {
    expect(formatMasterName('ANDHRA PRADESH')).toBe('Andhra Pradesh');
    expect(formatMasterName('SOUTH ANDAMANS')).toBe('South Andamans');
    expect(formatMasterName('  delhi ')).toBe('Delhi');
  });

  it('fetches and caches states and districts from CDN JSON', async () => {
    global.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/states.json')) {
        return {
          ok: true,
          json: async () => [
            { id: 2, name: 'DELHI', lgdcode: 7 },
            { id: 1, name: 'ANDHRA PRADESH', lgdcode: 28 },
          ],
        } as Response;
      }
      if (url.includes('/states/1/districts.json')) {
        return {
          ok: true,
          json: async () => [
            { id: 20, name: 'ANANTAPUR', state_id: 1, lgdcode: 88 },
          ],
        } as Response;
      }
      if (url.includes('/states/2/districts.json')) {
        return {
          ok: true,
          json: async () => [
            { id: 10, name: 'NEW DELHI', state_id: 2, lgdcode: 77 },
          ],
        } as Response;
      }
<<<<<<< HEAD
      return { ok: false, status: 404, json: async () => ({}) };
    }) as unknown as typeof global.fetch;
=======
      return { ok: false, status: 404, json: async () => ({}) } as Response;
    }) as typeof fetch;
>>>>>>> 9de1d47ae17c0f11e65029295478239598539bea

    const states = await fetchMasterStates();
    expect(states.map((state) => state.name)).toEqual([
      'ANDHRA PRADESH',
      'DELHI',
    ]);

    const districts = await fetchMasterDistrictsForStates([1, 2]);
    expect(districts).toHaveLength(2);
    expect(districts.map((district) => district.name)).toEqual([
      'ANANTAPUR',
      'NEW DELHI',
    ]);

    await expect(fetchMasterStates()).resolves.toHaveLength(2);
    await expect(fetchMasterDistrictsForStates([1, 2])).resolves.toHaveLength(
      2,
    );
    // Second pass hits memory/session cache — no extra network.
    expect(global.fetch).toHaveBeenCalledTimes(3);
  });

  it('returns empty district list for invalid state ids', async () => {
    await expect(fetchMasterDistrictsForStates([])).resolves.toEqual([]);
    await expect(fetchMasterDistricts(-1)).resolves.toEqual([]);
  });

  it('caches failed district lookups so 403 is not retried', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 403,
      json: async () => ({}),
    } as Response);

    await expect(fetchMasterDistricts(999)).resolves.toEqual([]);
    await expect(fetchMasterDistricts(999)).resolves.toEqual([]);
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });
});
