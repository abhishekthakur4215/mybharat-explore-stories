import { cn } from '@/lib/cn';

describe('cn', () => {
  it('merges class names', () => {
    expect(cn('a', 'b')).toContain('a');
    expect(cn('a', 'b')).toContain('b');
  });

  it('handles conditional and falsy values', () => {
    expect(cn('base', false && 'hidden', undefined, null, 'ok')).toBe('base ok');
  });

  it('resolves conflicting Tailwind classes', () => {
    expect(cn('p-2', 'p-4')).toBe('p-4');
  });
});
