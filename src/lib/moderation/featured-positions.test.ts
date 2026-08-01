import { buildFeaturedPositionOptions } from '@/lib/moderation/featured-positions';

describe('buildFeaturedPositionOptions', () => {
  it('marks occupied slots as not available', () => {
    expect(buildFeaturedPositionOptions([1, 2])).toEqual([
      { value: '1', label: 'Position 1 (not available)', disabled: true },
      { value: '2', label: 'Position 2 (not available)', disabled: true },
      { value: '3', label: 'Position 3 (available)', disabled: false },
    ]);
  });

  it('keeps the current slot selectable when editing', () => {
    expect(buildFeaturedPositionOptions([1, 2, 3], 2)).toEqual([
      { value: '1', label: 'Position 1 (not available)', disabled: true },
      { value: '2', label: 'Position 2 (assigned to this story)', disabled: false },
      { value: '3', label: 'Position 3 (not available)', disabled: true },
    ]);
  });
});
