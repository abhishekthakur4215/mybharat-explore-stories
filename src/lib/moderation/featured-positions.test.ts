import { buildFeaturedPositionOptions } from '@/lib/moderation/featured-positions';

describe('buildFeaturedPositionOptions', () => {
  it('excludes occupied slots', () => {
    expect(buildFeaturedPositionOptions([1, 2])).toEqual([{ value: '3', label: '3' }]);
  });

  it('keeps the current slot when editing an existing placement', () => {
    expect(buildFeaturedPositionOptions([1, 2, 3], 2)).toEqual([
      { value: '2', label: '2' },
    ]);
  });
});
