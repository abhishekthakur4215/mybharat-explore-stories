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
        };
      }
      if (url.includes('/states/1/districts.json')) {
        return {
          ok: true,
          json: async () => [
            { id: 20, name: 'ANANTAPUR', state_id: 1, lgdcode: 88 },
          ],
        };
      }
      if (url.includes('/states/2/districts.json')) {
        return {
          ok: true,
          json: async () => [
            { id: 10, name: 'NEW DELHI', state_id: 2, lgdcode: 77 },
          ],
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });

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
    expect(global.fetch).toHaveBeenCalledTimes(3);
  });

  it('returns empty district list for invalid state ids', async () => {
    await expect(fetchMasterDistrictsForStates([])).resolves.toEqual([]);
  });

  it('clears failed district cache so retries can succeed', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 500, json: async () => ({}) })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [
          { id: 10, name: 'NEW DELHI', state_id: 2, lgdcode: 77 },
        ],
      });

    await expect(fetchMasterDistricts(2)).rejects.toThrow(/CDN request failed/i);
    await expect(fetchMasterDistricts(2)).resolves.toHaveLength(1);
  });
});
