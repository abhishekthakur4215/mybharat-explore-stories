import type { ClipboardEvent, ChangeEvent } from 'react';

import {
  containsBlockedPlainText,
  containsMarkupOrCodeContent,
  decodeHtmlEntitiesForSanitize,
  sanitizeInput,
} from '@/utils/sanitizeBlogHtml';

export type PlainTextFieldMode = 'singleLine' | 'multiLine';

export function clampPlainTextLength(value: string, maxLength?: number): string {
  if (maxLength == null || maxLength <= 0) return value;
  return value.length <= maxLength ? value : value.slice(0, maxLength);
}

type NormalizePlainTextOptions = {
  /** Trim ends — use for API payloads; keep false during live typing. */
  trim?: boolean;
  /** Collapse runs of spaces to one — keep false during live typing so the cursor doesn't jump. */
  collapseSpaces?: boolean;
};

/** Collapse CR/LF/TAB runs; strip markup via sanitizeInput first. */
export function normalizePlainTextField(
  raw: string,
  mode: PlainTextFieldMode = 'multiLine',
  options?: NormalizePlainTextOptions,
): string {
  const shouldTrim = options?.trim ?? true;
  const shouldCollapseSpaces = options?.collapseSpaces ?? true;
  const sanitized = sanitizeInput(raw);
  const collapsed = sanitized
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[\t\f\v]+/g, ' ');
  let normalized =
    mode === 'singleLine' ? collapsed.replace(/\n+/g, ' ') : collapsed.replace(/\n{2,}/g, '\n');
  if (shouldCollapseSpaces) {
    normalized = normalized.replace(/ {2,}/g, ' ');
  }
  return shouldTrim ? normalized.trim() : normalized;
}

type PlainTextFieldOptions = {
  mode?: PlainTextFieldMode;
  /** Collapse runs of spaces to one — keep false during live typing so the cursor doesn't jump. */
  collapseSpaces?: boolean;
};

/** Apply live plain-text sanitization; rejects markup/code bulk inserts. */
export function resolvePlainTextFieldValue(
  raw: string,
  previousValue: string,
  options?: PlainTextFieldOptions,
): string {
  if (containsBlockedPlainText(raw) || containsMarkupOrCodeContent(raw)) {
    return previousValue;
  }

  const decoded = decodeHtmlEntitiesForSanitize(raw);
  const hadBrackets = /[<>]/.test(decoded);
  const sanitized = sanitizeInput(raw);

  if (containsMarkupOrCodeContent(sanitized)) {
    return previousValue;
  }

  // Multi-character bracket insert is almost always a markup paste.
  if (hadBrackets && raw.length > previousValue.length + 1) {
    return previousValue;
  }

  return normalizePlainTextField(sanitized, options?.mode ?? 'multiLine', {
    trim: false,
    collapseSpaces: options?.collapseSpaces,
  });
}

/** Apply live plain-text sanitization before updating state. */
export function sanitizePlainTextValue(
  raw: string,
  mode: PlainTextFieldMode = 'multiLine',
  options?: NormalizePlainTextOptions,
): string {
  return normalizePlainTextField(sanitizeInput(raw), mode, options);
}

/** Returns true when clipboard text must not be applied to a plain field. */
export function isBlockedPlainPaste(raw: string): boolean {
  return (
    containsBlockedPlainText(raw) ||
    containsMarkupOrCodeContent(raw) ||
    /[<>]/.test(decodeHtmlEntitiesForSanitize(raw))
  );
}

type SanitizedChangeOptions = {
  getValue?: () => string;
  onClearError?: () => void;
  mode?: PlainTextFieldMode;
  maxLength?: number;
  /** Collapse runs of spaces to one — keep false during live typing so the cursor doesn't jump. */
  collapseSpaces?: boolean;
};

/** Standard onChange for plain text inputs — sanitizes and rejects markup/code paste. */
export function createSanitizedChangeHandler(
  setValue: (value: string) => void,
  options?: SanitizedChangeOptions,
) {
  return (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const previousValue = options?.getValue?.() ?? '';
    const next = clampPlainTextLength(
      resolvePlainTextFieldValue(event.target.value, previousValue, {
        mode: options?.mode,
        collapseSpaces: options?.collapseSpaces,
      }),
      options?.maxLength,
    );
    setValue(next);
    if (next !== previousValue) {
      options?.onClearError?.();
    }
  };
}

/**
 * Standard onPaste for plain text inputs — text/plain only, markup/code rejected entirely.
 */
export function createSanitizedPasteHandler(
  currentValue: string,
  setValue: (value: string) => void,
  options?: SanitizedChangeOptions,
) {
  return (event: ClipboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    event.preventDefault();
    const raw = event.clipboardData.getData('text/plain');
    if (!raw || isBlockedPlainPaste(raw)) {
      return;
    }

    const sanitized = sanitizePlainTextValue(raw, options?.mode, { trim: false });
    if (!sanitized || containsMarkupOrCodeContent(sanitized)) {
      return;
    }

    const input = event.currentTarget;
    const start = input.selectionStart ?? currentValue.length;
    const end = input.selectionEnd ?? currentValue.length;
    const next = clampPlainTextLength(
      resolvePlainTextFieldValue(
        `${currentValue.slice(0, start)}${sanitized}${currentValue.slice(end)}`,
        currentValue,
        { mode: options?.mode },
      ),
      options?.maxLength,
    );
    setValue(next);
    if (next !== currentValue) {
      options?.onClearError?.();
    }

    requestAnimationFrame(() => {
      const pos = start + sanitized.length;
      input.setSelectionRange(pos, pos);
    });
  };
}

/** Sanitize a tag string before adding to the tag list. Returns null if invalid. */
export function sanitizeTagValue(raw: string): string | null {
  const next = sanitizePlainTextValue(raw).trim();
  if (!next || containsBlockedPlainText(next) || containsMarkupOrCodeContent(next)) {
    return null;
  }
  return next;
}

/** Sanitize podcast/URL fields — strip markup without breaking http(s) URLs. */
export function sanitizeUrlFieldValue(raw: string): string {
  return sanitizePlainTextValue(raw).trim();
}
