import {
  BLOCKED_CONTENT_MSG,
  containsBlockedHtmlPayload,
  containsBlockedPlainText,
  containsMarkupOrCodeContent,
  decodeHtmlEntitiesForSanitize,
  MARKUP_NOT_ALLOWED_MSG,
  sanitizeBlogHtml,
  sanitizeInput,
} from '@/utils/sanitizeBlogHtml';
import { isBlockedPlainPaste, resolvePlainTextFieldValue } from '@/lib/form/sanitizedTextHandlers';

const HERO_SECTION_PASTE =
  '<section className={styles.hero} aria-labelledby="hero-heading">' +
  '<div className={styles.background} aria-hidden="true" />';

const ACCORDION_PASTE =
  'import React from \'react\';\n\nconst PlaygroundComponentDemo = () => (\n' +
  '  div className="ux4g-accordion ux4g-accordion-arrow-right" id="accordionSimpleRight"\n' +
  '    div className="ux4g-accordion__item"\n' +
  '      button aria-controls="simpleRightOne" type="button" ux4g-toggle="collapse"\n' +
  '        span className="ux4g-accordion__title"Accordion Item/span\n' +
  '      /button\n' +
  '    /div\n' +
  '  /div\n' +
  ');\n\nexport default PlaygroundComponentDemo;';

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

describe('containsMarkupOrCodeContent', () => {
  it('detects JSX/HTML and component code pastes', () => {
    expect(containsMarkupOrCodeContent(HERO_SECTION_PASTE)).toBe(true);
    expect(containsMarkupOrCodeContent(ACCORDION_PASTE)).toBe(true);
    expect(containsMarkupOrCodeContent('Valid story title')).toBe(false);
  });

  it('detects markup even after angle brackets are stripped', () => {
    expect(containsMarkupOrCodeContent(sanitizeInput(ACCORDION_PASTE))).toBe(
      true,
    );
  });
});

describe('containsBlockedHtmlPayload', () => {
  it('detects script and event handlers', () => {
    expect(containsBlockedHtmlPayload('<script>alert(1)</script>')).toBe(true);
    expect(containsBlockedHtmlPayload('<img src=x onerror=alert(1)>')).toBe(
      true,
    );
    expect(containsBlockedHtmlPayload('<p>Hello</p>')).toBe(false);
  });
});

describe('containsBlockedPlainText', () => {
  it('blocks script-like and markup plain text', () => {
    expect(containsBlockedPlainText('<script>alert(1)</script>')).toBe(true);
    expect(containsBlockedPlainText(ACCORDION_PASTE)).toBe(true);
    expect(containsBlockedPlainText('Valid story title')).toBe(false);
  });
});

describe('plain field paste rejection', () => {
  it('blocks accordion/component code paste entirely', () => {
    expect(isBlockedPlainPaste(ACCORDION_PASTE)).toBe(true);
    expect(resolvePlainTextFieldValue(ACCORDION_PASTE, 'Existing title')).toBe(
      'Existing title',
    );
  });
});

describe('messages', () => {
  it('exposes user-facing errors', () => {
    expect(BLOCKED_CONTENT_MSG).toMatch(/not allowed/i);
    expect(MARKUP_NOT_ALLOWED_MSG).toMatch(/markup/i);
  });
});

describe('decodeHtmlEntitiesForSanitize', () => {
  it('decodes entity-encoded markup in the browser', () => {
    expect(decodeHtmlEntitiesForSanitize('&lt;script&gt;')).toBe('<script>');
    expect(decodeHtmlEntitiesForSanitize('')).toBe('');
  });

  it('falls back to regex decoding when entities are present', () => {
    expect(decodeHtmlEntitiesForSanitize('&#60;b&#62;')).toBe('<b>');
  });
});

describe('sanitizeBlogHtml', () => {
  it('keeps safe rich text and strips unsafe links', () => {
    const html = sanitizeBlogHtml(
      '<p>Hello <a href="https://example.com">link</a></p>' +
        '<img src="javascript:alert(1)" alt="x" />' +
        '<img src="https://cdn.test/ok.jpg" alt="ok" />',
    );
    expect(html).toContain('Hello');
    expect(html).toContain('https://example.com');
    expect(html).not.toMatch(/javascript:/i);
    expect(html).toContain('https://cdn.test/ok.jpg');
  });

  it('keeps CDN-relative image paths and drops blob urls', () => {
    const html = sanitizeBlogHtml(
      '<img src="/articles/cover.jpg" alt="cover" />' +
        '<img src="blob:http://localhost:3000/abc" alt="temp" />',
    );
    expect(html).toContain('/articles/cover.jpg');
    expect(html).not.toMatch(/blob:/i);
  });
});
