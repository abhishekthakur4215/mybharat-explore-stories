'use client';

import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type KeyboardEvent,
} from 'react';

import {
  containsBlockedHtmlPayload,
  containsBlockedPlainText,
  sanitizeBlogHtml,
  sanitizeInput,
  sanitizePastedHtml,
} from '@/utils/sanitizeBlogHtml';
import { truncateHtmlToPlainTextLength } from '../StoryRichTextEditor';
import styles from '../written-story.module.css';

type FormattedTextInputProps = {
  id?: string;
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  maxLength?: number;
  invalid?: boolean;
  required?: boolean;
  describedBy?: string;
  ariaLabel?: string;
  singleLine?: boolean;
  showCounter?: boolean;
  minHeight?: number | string;
};

function getPlainTextLength(html: string): number {
  if (!html) return 0;
  if (typeof document === 'undefined') {
    return html.replace(/<[^>]*>/g, '').trim().length;
  }
  const temp = document.createElement('div');
  temp.innerHTML = html;
  return (temp.textContent || temp.innerText || '').replace(/\r\n/g, '\n').length;
}

export function FormattedShortDescriptionInput({
  id = 'short-desc',
  value,
  onChange,
  placeholder = 'Write a short summary about this story',
  maxLength = 250,
  invalid = false,
  required = false,
  describedBy,
  ariaLabel = 'Short Description',
  singleLine = false,
  showCounter = true,
  minHeight,
}: FormattedTextInputProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const [focused, setFocused] = useState(false);
  const isInternalUpdateRef = useRef(false);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;

    if (!('value' in editor)) {
      Object.defineProperty(editor, 'value', {
        configurable: true,
        get() {
          return this.textContent || this.innerText || '';
        },
        set(val: string) {
          this.innerHTML = val || '';
        },
      });
    }

    if (isInternalUpdateRef.current) {
      isInternalUpdateRef.current = false;
      return;
    }

    if (editor.innerHTML !== value) {
      editor.innerHTML = value || '';
    }
  }, [value]);

  const plainLength = getPlainTextLength(value);
  const isEmpty = !value || value.trim() === '' || value === '<p></p>' || value === '<br>';

  const syncValue = () => {
    const editor = editorRef.current;
    if (!editor) return;

    let rawHtml = editor.innerHTML;
    if (maxLength) {
      const currentLen = getPlainTextLength(rawHtml);
      if (currentLen > maxLength) {
        rawHtml = truncateHtmlToPlainTextLength(rawHtml, maxLength);
        editor.innerHTML = rawHtml;
      }
    }
    const text = (editor.textContent || editor.innerText || '').trim();

    isInternalUpdateRef.current = true;
    if (!text && (!rawHtml || rawHtml === '<p></p>' || rawHtml === '<br>')) {
      onChange('');
    } else {
      onChange(rawHtml);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (singleLine && event.key === 'Enter') {
      event.preventDefault();
      return;
    }

    if (!maxLength) return;

    const isControlKey =
      event.ctrlKey ||
      event.metaKey ||
      [
        'Backspace',
        'Delete',
        'ArrowLeft',
        'ArrowRight',
        'ArrowUp',
        'ArrowDown',
        'Tab',
        'Escape',
      ].includes(event.key);

    if (isControlKey) return;

    const currentLen = getPlainTextLength(editorRef.current?.innerHTML ?? '');
    if (currentLen >= maxLength) {
      const sel = window.getSelection();
      const hasSelection = sel && !sel.isCollapsed && sel.toString().length > 0;
      if (!hasSelection) {
        event.preventDefault();
      }
    }
  };

  const handlePaste = (event: ClipboardEvent<HTMLDivElement>) => {
    event.preventDefault();
    const rawPlain = event.clipboardData.getData('text/plain');
    const rawHtml = event.clipboardData.getData('text/html');

    if (rawPlain && containsBlockedHtmlPayload(rawPlain)) {
      return;
    }

    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();

    // Check if HTML clipboard has styling (bold, italic, style, etc.)
    if (
      rawHtml &&
      (rawHtml.includes('<b') ||
        rawHtml.includes('<strong') ||
        rawHtml.includes('<i') ||
        rawHtml.includes('<em') ||
        rawHtml.includes('<u') ||
        rawHtml.includes('<span') ||
        rawHtml.includes('<p') ||
        rawHtml.includes('<h') ||
        rawHtml.includes('style='))
    ) {
      let sanitizedHtml = sanitizePastedHtml(rawHtml, {
        allowHeadings: false,
        allowImages: false,
      }).trim();
      sanitizedHtml = sanitizedHtml
        .replace(/^(?:<p>\s*(?:<br\s*\/?>)?\s*<\/p>|<br\s*\/?>|\s)+/gi, '')
        .replace(/(?:<p>\s*(?:<br\s*\/?>)?\s*<\/p>|<br\s*\/?>|\s)+$/gi, '');
      if (singleLine) {
        sanitizedHtml = sanitizedHtml.replace(/<\/?(?:p|div|br)[^>]*>/gi, ' ');
      }

      if (sanitizedHtml) {
        if (maxLength) {
          const currentLen = getPlainTextLength(editor.innerHTML ?? '');
          const available = maxLength - currentLen;
          if (available <= 0) return;
          const snippetLength = getPlainTextLength(sanitizedHtml);
          if (snippetLength > available) {
            sanitizedHtml = truncateHtmlToPlainTextLength(sanitizedHtml, available);
          }
        }

        try {
          const ok = document.execCommand('insertHTML', false, sanitizedHtml);
          if (ok) {
            syncValue();
            return;
          }
        } catch {
          // Fall through to plain text
        }
      }
    }

    let sanitized = sanitizeInput(rawPlain || '');
    if (!sanitized) return;

    if (singleLine) {
      sanitized = sanitized.replace(/[\r\n]+/g, ' ');
    } else {
      sanitized = sanitized.replace(/\r\n/g, '\n').replace(/\n{2,}/g, '\n');
    }

    if (maxLength) {
      const currentLen = getPlainTextLength(editor.innerHTML ?? '');
      const available = maxLength - currentLen;
      if (available <= 0) return;
      if (sanitized.length > available) {
        sanitized = sanitized.slice(0, available);
      }
    }

    try {
      const ok = document.execCommand('insertText', false, sanitized);
      if (!ok) throw new Error('execCommand failed');
    } catch {
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0) {
        const range = sel.getRangeAt(0);
        range.deleteContents();
        const textNode = document.createTextNode(sanitized);
        range.insertNode(textNode);
        range.setStartAfter(textNode);
        range.collapse(true);
      }
    }

    syncValue();
  };

  if (singleLine) {
    return (
      <div
        className={`ux4g-input ${styles.insideBoxInputWrapper} ${
          invalid ? styles.inputInvalid : ''
        }`}
        style={{ position: 'relative', display: 'flex', alignItems: 'center' }}
        onClick={() => editorRef.current?.focus()}
      >
        {isEmpty && !focused ? (
          <span
            style={{
              position: 'absolute',
              left: '12px',
              color: '#9e9e9e',
              fontSize: '14px',
              pointerEvents: 'none',
              userSelect: 'none',
            }}
            aria-hidden="true"
          >
            {placeholder}
          </span>
        ) : null}

        <div
          id={id}
          ref={editorRef}
          className="ux4g-input-input"
          contentEditable
          role="textbox"
          aria-multiline="false"
          aria-label={ariaLabel}
          aria-required={required}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          suppressContentEditableWarning
          style={{
            width: '100%',
            minHeight: '24px',
            outline: 'none',
            whiteSpace: 'nowrap',
            overflowX: 'auto',
            paddingRight: showCounter && maxLength ? '55px' : undefined,
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onInput={syncValue}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
        />

        {showCounter && maxLength ? (
          <span
            className={`${styles.insideBoxCounterInput} ${
              plainLength >= maxLength ? styles.counterReached : ''
            }`}
          >
            {plainLength}/{maxLength}
          </span>
        ) : null}
      </div>
    );
  }

  return (
    <div
      className={`ux4g-textarea ux4g-textarea-sm ${styles.textareaShell} ${
        invalid ? 'ux4g-textarea-error' : ''
      }`}
      style={{ position: 'relative' }}
      onClick={() => editorRef.current?.focus()}
    >
      {isEmpty && !focused ? (
        <span
          style={{
            position: 'absolute',
            top: '10px',
            left: '14px',
            color: '#9e9e9e',
            fontSize: '14px',
            lineHeight: '20px',
            pointerEvents: 'none',
            userSelect: 'none',
          }}
          aria-hidden="true"
        >
          {placeholder}
        </span>
      ) : null}

      <div
        id={id}
        ref={editorRef}
        className="ux4g-textarea-input"
        contentEditable
        role="textbox"
        aria-multiline="true"
        aria-label={ariaLabel}
        aria-required={required}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        suppressContentEditableWarning
        style={{
          minHeight: minHeight ?? '80px',
          outline: 'none',
          wordBreak: 'break-word',
          whiteSpace: 'pre-wrap',
          paddingBottom: showCounter ? '24px' : undefined,
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onInput={syncValue}
        onKeyDown={handleKeyDown}
        onPaste={handlePaste}
      />

      {showCounter && maxLength ? (
        <span
          className={`${styles.insideBoxCounterTextarea} ${
            plainLength >= maxLength ? styles.counterReached : ''
          }`}
        >
          {plainLength}/{maxLength}
        </span>
      ) : null}
    </div>
  );
}
