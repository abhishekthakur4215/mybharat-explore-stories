import {
  availableFeaturedPositionOptions,
  buildFeaturedPositionOptions,
  isFeaturedPositionAvailable,
} from '@/lib/moderation/featured-positions';

describe('buildFeaturedPositionOptions', () => {
  it('keeps occupied slots selectable for replace', () => {
    const opts = buildFeaturedPositionOptions([1, 2]);
    expect(opts).toEqual([
      { value: '1', label: 'Position 1 (will replace)', disabled: false },
      { value: '2', label: 'Position 2 (will replace)', disabled: false },
      { value: '3', label: 'Position 3 (available)', disabled: false },
    ]);
    expect(availableFeaturedPositionOptions(opts)).toHaveLength(3);
  });

  it('keeps the current slot selectable when editing and checks availability', () => {
    expect(buildFeaturedPositionOptions([1, 2, 3], 2)).toEqual([
      { value: '1', label: 'Position 1 (will replace)', disabled: false },
      {
        value: '2',
        label: 'Position 2 (assigned to this story)',
        disabled: false,
      },
      { value: '3', label: 'Position 3 (will replace)', disabled: false },
    ]);
    expect(isFeaturedPositionAvailable(0, [1])).toBe(false);
    expect(isFeaturedPositionAvailable(2, [1, 2], 2)).toBe(true);
    expect(isFeaturedPositionAvailable(1, [1, 2], 2)).toBe(false);
  });
});
