import {
  applyMarkDataColors,
  decodeHtmlEntitiesForSanitize,
  normalizeRichEditorHtmlWithDomPurify,
  sanitizeAndRepairBlogHtml,
} from '@/utils/sanitizeBlogHtml';

describe('decodeHtmlEntitiesForSanitize', () => {
  it('decodes &lt;script&gt; into a real script tag', () => {
    const out = decodeHtmlEntitiesForSanitize('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(out).toBe('<script>alert(1)</script>');
  });

  it('decodes numeric and hex encoded angle brackets', () => {
    expect(decodeHtmlEntitiesForSanitize('&#60;b&#62;')).toBe('<b>');
    expect(decodeHtmlEntitiesForSanitize('&#x3c;b&#x3e;')).toBe('<b>');
  });

  it('returns empty string for blank input', () => {
    expect(decodeHtmlEntitiesForSanitize('')).toBe('');
    expect(decodeHtmlEntitiesForSanitize('   ')).toBe('');
  });

  it('leaves plain text untouched', () => {
    expect(decodeHtmlEntitiesForSanitize('Hello world')).toBe('Hello world');
  });
});

describe('normalizeRichEditorHtmlWithDomPurify', () => {
  it('decodes, sanitizes with the provided purify instance, then repairs colors', () => {
    const fakePurify = {
      sanitize: jest.fn((dirty: string) =>
        dirty.replace(/<script[^>]*>.*?<\/script>/gi, ''),
      ),
    };

    const out = normalizeRichEditorHtmlWithDomPurify(
      '&lt;script&gt;alert(1)&lt;/script&gt;<mark data-color="#00ff00">Hi</mark>',
      fakePurify,
    );

    expect(fakePurify.sanitize).toHaveBeenCalledWith(
      '<script>alert(1)</script><mark data-color="#00ff00">Hi</mark>',
      expect.any(Object),
    );
    expect(out).not.toContain('<script');
    expect(out).toContain('background-color: #00ff00');
  });

  it('returns empty string for blank input without calling purify', () => {
    const fakePurify = { sanitize: jest.fn() };
    expect(normalizeRichEditorHtmlWithDomPurify('   ', fakePurify)).toBe('');
    expect(fakePurify.sanitize).not.toHaveBeenCalled();
  });
});

describe('applyMarkDataColors', () => {
  it('sets backgroundColor on mark[data-color] elements within root', () => {
    const root = document.createElement('div');
    root.innerHTML = '<mark data-color="#ff00aa">Highlighted</mark><p>Plain</p>';
    document.body.appendChild(root);

    applyMarkDataColors(root);

    const mark = root.querySelector('mark') as HTMLElement;
    expect(mark.style.backgroundColor).toBe('rgb(255, 0, 170)');
    document.body.removeChild(root);
  });

  it('ignores unsafe data-color values', () => {
    const root = document.createElement('div');
    root.innerHTML = '<mark data-color="red; url(javascript:alert(1))">Bad</mark>';

    applyMarkDataColors(root);

    const mark = root.querySelector('mark') as HTMLElement;
    expect(mark.style.backgroundColor).toBe('');
  });

  it('is a no-op when root is null/undefined', () => {
    expect(() => applyMarkDataColors(null)).not.toThrow();
    expect(() => applyMarkDataColors(undefined)).not.toThrow();
  });
});

describe('sanitizeAndRepairBlogHtml', () => {
  it('restores highlight colors from data-color attributes', () => {
    const out = sanitizeAndRepairBlogHtml(
      '<mark data-color="#00ff00">Hi</mark>',
    );
    expect(out).toContain('background-color: #00ff00');
  });
});
