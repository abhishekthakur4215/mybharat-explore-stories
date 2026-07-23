import {
  clearStatesDistrictsCache,
  districtsMasterPath,
  formatMasterName,
  STATES_MASTER_PATH,
} from '@/lib/api/states-districts';
import { COMMON_CDN_BASE_URL } from '@/constants/constants';

describe('states-districts CDN helpers', () => {
  afterEach(() => {
    clearStatesDistrictsCache();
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
});
