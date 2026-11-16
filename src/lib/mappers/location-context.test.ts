import {
  resolveDistrictIdByName,
  resolveStateIdByName,
  itemNeedsMasterLocationLookup,
  loadLocationContext,
  parseMasterId,
} from '@/lib/mappers/location-context';

jest.mock('@/lib/api/states-districts', () => ({
  fetchMasterStates: jest.fn().mockResolvedValue([
    { id: 35, name: 'UTTAR PRADESH', lgdcode: 1 },
  ]),
  fetchMasterDistrictsForStates: jest.fn().mockResolvedValue([
    { id: 726, name: 'LUCKNOW', state_id: 35, lgdcode: 2 },
  ]),
}));

import {
  fetchMasterDistrictsForStates,
  fetchMasterStates,
} from '@/lib/api/states-districts';

describe('location-context', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('finds master state and district ids by name', () => {
    expect(
      resolveStateIdByName([{ id: 35, name: 'UTTAR PRADESH', lgdcode: 1 }], 'Uttar Pradesh'),
    ).toBe(35);
    expect(
      resolveDistrictIdByName(
        [{ id: 726, name: 'LUCKNOW', state_id: 35, lgdcode: 2 }],
        'Lucknow',
      ),
    ).toBe(726);
  });

  it('parses string master ids', () => {
    expect(parseMasterId('35')).toBe(35);
    expect(parseMasterId('')).toBeUndefined();
    expect(parseMasterId(0)).toBeUndefined();
    expect(parseMasterId('0')).toBeUndefined();
  });

  it('skips CDN when API names are already present', () => {
    expect(
      itemNeedsMasterLocationLookup({
        stateName: 'Uttar Pradesh',
        districtName: 'Lucknow',
        stateId: 35,
        districtId: 726,
      }),
    ).toBe(false);
  });

  it('preferMasterIds always loads when ids exist even with junk labels', () => {
    expect(
      itemNeedsMasterLocationLookup(
        {
          stateName: 'whatever',
          districtName: 'lko lko',
          stateId: 35,
          districtId: 745,
        },
        { preferMasterIds: true },
      ),
    ).toBe(true);
  });

  it('loads master data only when ids need resolving', async () => {
    const context = await loadLocationContext([
      {
        stateName: 'Uttar Pradesh',
        districtName: 'Lucknow',
      },
      {
        stateId: 35,
        districtId: 726,
      },
    ]);

    expect(fetchMasterStates).toHaveBeenCalledTimes(1);
    expect(fetchMasterDistrictsForStates).toHaveBeenCalledWith([35]);
    expect(context.states).toHaveLength(1);
    expect(context.districts).toHaveLength(1);
  });

  it('filters unknown state ids before district fetch', async () => {
    await loadLocationContext(
      [
        { stateId: 35, districtId: 726 },
        { stateId: 999, districtId: 1 },
      ],
      { preferMasterIds: true },
    );

    expect(fetchMasterDistrictsForStates).toHaveBeenCalledWith([35]);
  });

  it('returns empty context when every item has labels', async () => {
    const context = await loadLocationContext([
      {
        stateName: 'UTTAR PRADESH',
        districtName: 'LUCKNOW',
      },
    ]);

    expect(fetchMasterStates).not.toHaveBeenCalled();
    expect(fetchMasterDistrictsForStates).not.toHaveBeenCalled();
    expect(context).toEqual({ states: [], districts: [] });
  });
});
