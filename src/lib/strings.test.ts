import { firstNonEmpty, firstString } from './strings';

describe('firstString', () => {
  it('returns the first non-empty trimmed string representation', () => {
    expect(firstString(null, undefined, '  ', 0, 'later')).toBe('0');
    expect(firstNonEmpty('  Asha  ', 'Bharat')).toBe('Asha');
  });

  it('returns an empty string when every candidate is empty or nullish', () => {
    expect(firstString(null, undefined, '', '  ')).toBe('');
  });
});
