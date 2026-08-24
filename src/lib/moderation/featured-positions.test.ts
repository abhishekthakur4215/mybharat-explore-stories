import { buildFeaturedPositionOptions } from '@/lib/moderation/featured-positions';

describe('buildFeaturedPositionOptions', () => {
  it('keeps occupied slots selectable for replace', () => {
    expect(buildFeaturedPositionOptions([1, 2])).toEqual([
      { value: '1', label: 'Position 1 (will replace)', disabled: false },
      { value: '2', label: 'Position 2 (will replace)', disabled: false },
      { value: '3', label: 'Position 3 (available)', disabled: false },
    ]);
  });

  it('keeps the current slot selectable when editing', () => {
    expect(buildFeaturedPositionOptions([1, 2, 3], 2)).toEqual([
      { value: '1', label: 'Position 1 (will replace)', disabled: false },
      {
        value: '2',
        label: 'Position 2 (assigned to this story)',
        disabled: false,
      },
      { value: '3', label: 'Position 3 (will replace)', disabled: false },
    ]);
  });
});
