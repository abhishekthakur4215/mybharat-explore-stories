import { sanitizeInput } from '@/utils/sanitizeBlogHtml';

describe('sanitizeInput', () => {
  it('strips tags and script vectors', () => {
    expect(sanitizeInput('<script>alert(1)</script>hi')).toBe(
      'scriptalert(1)/scripthi',
    );
    expect(sanitizeInput('javascript:alert(1)')).not.toMatch(/javascript/i);
    expect(sanitizeInput('data:text/html,x')).not.toMatch(/^data/i);
  });

  it('decodes entity-encoded brackets before stripping', () => {
    expect(sanitizeInput('&lt;b&gt;ok&lt;/b&gt;')).toBe('bok/b');
  });

  it('handles nullish input', () => {
    expect(sanitizeInput(undefined as unknown as string)).toBe('');
  });
});
