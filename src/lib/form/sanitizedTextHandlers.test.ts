import type { ChangeEvent } from 'react';

import {
  createSanitizedChangeHandler,
  isBlockedPlainPaste,
  resolvePlainTextFieldValue,
  sanitizeTagValue,
} from '@/lib/form/sanitizedTextHandlers';

const ACCORDION_PASTE =
  'div className="ux4g-accordion" id="accordionSimpleRight" export default Demo;';

describe('sanitizedTextHandlers', () => {
  it('blocks accordion/component code paste payloads', () => {
    expect(isBlockedPlainPaste(ACCORDION_PASTE)).toBe(true);
    expect(resolvePlainTextFieldValue(ACCORDION_PASTE, 'My title')).toBe(
      'My title',
    );
  });

  it('sanitizes normal text', () => {
    expect(resolvePlainTextFieldValue('Youth success story', '')).toBe(
      'Youth success story',
    );
  });

  it('sanitizes tag values and rejects blocked tags', () => {
    expect(sanitizeTagValue('  Youth  ')).toBe('Youth');
    expect(sanitizeTagValue(ACCORDION_PASTE)).toBeNull();
  });

  it('createSanitizedChangeHandler rejects markup paste via previous value', () => {
    let value = 'My title';
    const handler = createSanitizedChangeHandler((next) => {
      value = next;
    }, { getValue: () => value });

    handler({
      target: { value: ACCORDION_PASTE },
    } as ChangeEvent<HTMLInputElement>);

    expect(value).toBe('My title');
  });
});
