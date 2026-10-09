import type { ChangeEvent, ClipboardEvent } from 'react';

import {
  createSanitizedChangeHandler,
  createSanitizedPasteHandler,
  isBlockedPlainPaste,
  normalizePlainTextField,
  resolvePlainTextFieldValue,
  sanitizePlainTextValue,
  sanitizeTagValue,
  sanitizeUrlFieldValue,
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
    expect(sanitizePlainTextValue('  hello  ')).toBe('hello');
    expect(resolvePlainTextFieldValue('Story ', 'Story')).toBe('Story ');
    expect(resolvePlainTextFieldValue('Story Title', 'Story ')).toBe(
      'Story Title',
    );
  });

  it('normalizes line breaks for singleLine and multiLine modes', () => {
    expect(normalizePlainTextField('Title\r\nline two', 'singleLine')).toBe(
      'Title line two',
    );
    expect(normalizePlainTextField('Summary\nline two', 'multiLine')).toBe(
      'Summary\nline two',
    );
    expect(normalizePlainTextField('Summary\n\nline two', 'multiLine')).toBe(
      'Summary\nline two',
    );
  });

  it('rejects multi-character bracket inserts', () => {
    expect(resolvePlainTextFieldValue('<b>title</b>', 'My title')).toBe(
      'My title',
    );
  });

  it('sanitizes tag values and rejects blocked tags', () => {
    expect(sanitizeTagValue('  Youth  ')).toBe('Youth');
    expect(sanitizeTagValue(ACCORDION_PASTE)).toBeNull();
    expect(sanitizeTagValue('   ')).toBeNull();
  });

  it('sanitizes URL fields without trimming protocol', () => {
    expect(sanitizeUrlFieldValue('  https://example.com  ')).toBe(
      'https://example.com',
    );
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

  it('createSanitizedChangeHandler clears field errors on valid edits', () => {
    let value = 'My title';
    const onClearError = jest.fn();
    const handler = createSanitizedChangeHandler((next) => {
      value = next;
    }, { getValue: () => value, onClearError });

    handler({
      target: { value: 'Updated title' },
    } as ChangeEvent<HTMLInputElement>);

    expect(value).toBe('Updated title');
    expect(onClearError).toHaveBeenCalled();
  });

  it('createSanitizedPasteHandler inserts sanitized plain text', () => {
    let value = 'Hello ';
    const onClearError = jest.fn();
    const input = document.createElement('input');
    input.value = value;
    input.setSelectionRange(6, 6);

    const handler = createSanitizedPasteHandler(value, (next) => {
      value = next;
      input.value = next;
    }, { onClearError });

    handler({
      preventDefault: jest.fn(),
      clipboardData: {
        getData: () => 'world',
      },
      currentTarget: input,
    } as unknown as ClipboardEvent<HTMLInputElement>);

    expect(value).toBe('Hello world');
    expect(onClearError).toHaveBeenCalled();
  });

  it('createSanitizedPasteHandler clamps pasted text to maxLength', () => {
    let value = 'a'.repeat(400);
    const input = document.createElement('textarea');
    input.value = value;
    input.setSelectionRange(value.length, value.length);

    const handler = createSanitizedPasteHandler(value, (next) => {
      value = next;
      input.value = next;
    }, { maxLength: 500 });

    handler({
      preventDefault: jest.fn(),
      clipboardData: {
        getData: () => 'b'.repeat(200),
      },
      currentTarget: input,
    } as unknown as ClipboardEvent<HTMLTextAreaElement>);

    expect(value).toHaveLength(500);
  });

  it('createSanitizedPasteHandler ignores blocked clipboard payloads', () => {
    let value = 'Hello';
    const input = document.createElement('input');
    const handler = createSanitizedPasteHandler(value, (next) => {
      value = next;
    });

    handler({
      preventDefault: jest.fn(),
      clipboardData: {
        getData: () => ACCORDION_PASTE,
      },
      currentTarget: input,
    } as unknown as ClipboardEvent<HTMLInputElement>);

    expect(value).toBe('Hello');
  });
});
