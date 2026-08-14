'use client';

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ClipboardEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react';

import {
  containsBlockedPlainText,
  containsMarkupOrCodeContent,
  sanitizeBlogHtml,
  sanitizeInput,
} from '@/utils/sanitizeBlogHtml';
import { buildCdnUrl } from '@/lib/api/blog-config';

import styles from './story-rich-text-editor.module.css';

type StoryRichTextEditorProps = {
  id?: string;
  value: string;
  onChange: (html: string) => void;
  required?: boolean;
  invalid?: boolean;
  describedBy?: string;
  ariaLabel?: string;
  placeholderVariant?: 'story' | 'plain';
  placeholder?: string;
  maxLength?: number;
  maxImages?: number;
  uploadImage?: (file: File) => Promise<string>;
};

function BoldIcon() {
  return (
    <span style={{ fontWeight: 800, fontSize: 14, fontFamily: 'serif', lineHeight: 1 }}>
      B
    </span>
  );
}

function ImageIcon() {
  return (
    <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
      <rect x="2.5" y="2.5" width="15" height="15" rx="3" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="7" cy="7" r="1.5" fill="currentColor" />
      <path d="M4 14.5l4.5-4.5 3 3 2.5-2.5 3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function QuoteIcon() {
  return (
    <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
      <path
        d="M4.5 12.5C4.5 9.5 6 8 8.5 7.5v2C7 9.8 6.5 10.8 6.5 12h2v3.5H4.5V12.5zm7 0C11.5 9.5 13 8 15.5 7.5v2c-1.5.3-2 1.3-2 2.5h2v3.5h-4V12.5z"
        fill="currentColor"
      />
    </svg>
  );
}

function ListIcon() {
  return (
    <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
      <path
        d="M7 6h9M7 10h9M7 14h9"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="3.5" cy="6" r="1.2" fill="currentColor" />
      <circle cx="3.5" cy="10" r="1.2" fill="currentColor" />
      <circle cx="3.5" cy="14" r="1.2" fill="currentColor" />
    </svg>
  );
}

function LinkIcon() {
  return (
    <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
      <path
        d="M8.5 11.5a3.5 3.5 0 0 0 5 0l2-2a3.5 3.5 0 1 0-5-5L9 6"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M11.5 8.5a3.5 3.5 0 0 0-5 0l-2 2a3.5 3.5 0 1 0 5 5L11 14"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

type ToolBtnProps = {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
};

function ToolBtn({ label, active, disabled, onClick, children }: ToolBtnProps) {
  return (
    <button
      type="button"
      className={`${styles.toolBtn} ${active ? styles.toolBtnActive : ''}`}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(event) => {
        // Keep selection inside contenteditable.
        event.preventDefault();
        onClick();
      }}
    >
      {children}
    </button>
  );
}

function isEmptyHtml(html: string): boolean {
  const text = html
    .replace(/<br\s*\/?>/gi, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .trim();
  return text.length === 0 && !/<img\b[^>]*>/i.test(html);
}

function getPlainTextLength(html: string): number {
  return html
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim().length;
}

function getImageCount(html: string): number {
  return (html.match(/<img\b[^>]*>/gi) || []).length;
}

/**
 * Rich Text Editor matching the Figma UI for Story Content.
 * Features fixed top-left toolbar (H1, Bold, Image, Quote, List, Link) and structured placeholder.
 */
export function StoryRichTextEditor({
  id,
  value,
  onChange,
  required,
  invalid,
  describedBy,
  ariaLabel = 'Story description',
  placeholderVariant = 'story',
  placeholder = 'Write your story…',
  maxLength,
  maxImages,
  uploadImage,
}: StoryRichTextEditorProps) {
  const autoId = useId();
  const editorId = id ?? autoId;
  const editorRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const objectUrlsRef = useRef<Set<string>>(new Set());
  const [focused, setFocused] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [active, setActive] = useState({
    h1: false,
    bold: false,
    list: false,
    quote: false,
  });

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    const sanitized = sanitizeBlogHtml(value);
    if (el.innerHTML !== sanitized) {
      el.innerHTML = sanitized || '';
    }
  }, [value]);

  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  function syncFromEditor() {
    const html = editorRef.current?.innerHTML ?? '';
    const sanitized = sanitizeBlogHtml(html);
    onChange(sanitized);
    refreshActive();
  }

  function onEditorKeyDown(event: KeyboardEvent<HTMLDivElement>) {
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
        'Enter',
      ].includes(event.key);
    if (isControlKey) return;

    const currentLength = getPlainTextLength(editorRef.current?.innerHTML ?? '');
    if (currentLength >= maxLength) {
      event.preventDefault();
    }
  }

  function onEditorPaste(event: ClipboardEvent<HTMLDivElement>) {
    const raw = event.clipboardData.getData('text/plain');
    if (
      !raw ||
      containsBlockedPlainText(raw) ||
      containsMarkupOrCodeContent(raw)
    ) {
      event.preventDefault();
      return;
    }

    let sanitized = sanitizeInput(raw);
    if (!sanitized) {
      event.preventDefault();
      return;
    }

    if (maxLength) {
      const currentLength = getPlainTextLength(editorRef.current?.innerHTML ?? '');
      const available = maxLength - currentLength;
      if (available <= 0) {
        event.preventDefault();
        return;
      }
      if (sanitized.length > available) {
        sanitized = sanitized.slice(0, available);
      }
    }

    event.preventDefault();
    editorRef.current?.focus();
    document.execCommand('insertText', false, sanitized);
    syncFromEditor();
  }

  function refreshActive() {
    try {
      const formatBlock = document.queryCommandValue('formatBlock');
      setActive({
        h1: formatBlock === 'h1' || formatBlock === 'H1',
        bold: document.queryCommandState('bold'),
        list: document.queryCommandState('insertUnorderedList'),
        quote: formatBlock === 'blockquote' || formatBlock === 'BLOCKQUOTE',
      });
    } catch {
      // ignore when selection is outside editor
    }
  }

  function run(command: string, commandValue?: string) {
    editorRef.current?.focus();
    document.execCommand(command, false, commandValue);
    syncFromEditor();
  }

  function applyHeading() {
    const block = document.queryCommandValue('formatBlock');
    const isH1 = block === 'h1' || block === 'H1';
    run('formatBlock', isH1 ? 'p' : 'h1');
  }

  function applyQuote() {
    const block = document.queryCommandValue('formatBlock');
    const isQuote = block === 'blockquote' || block === 'BLOCKQUOTE';
    run('formatBlock', isQuote ? 'p' : 'blockquote');
  }

  function applyLink() {
    const url = window.prompt('Enter link URL');
    if (!url?.trim()) return;
    const safe = url.trim();
    if (!/^https?:\/\//i.test(safe) && !safe.startsWith('/')) {
      window.alert('Please enter a valid http(s) URL.');
      return;
    }
    run('createLink', safe);
  }

  async function onImageSelected(file: File | null) {
    if (!file || !file.type.startsWith('image/')) return;
    if (maxImages && getImageCount(value) >= maxImages) {
      window.alert(`Maximum ${maxImages} images are allowed.`);
      return;
    }

    if (uploadImage) {
      setUploading(true);
      try {
        const path = await uploadImage(file);
        const src = buildCdnUrl(path);
        run('insertImage', src);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Image upload failed. Please try again.';
        window.alert(msg);
      } finally {
        setUploading(false);
      }
    } else {
      const objectUrl = URL.createObjectURL(file);
      objectUrlsRef.current.add(objectUrl);
      run('insertImage', objectUrl);
    }
  }

  const showPlaceholder = isEmptyHtml(value) && !focused;
  const currentTextLength = getPlainTextLength(value);
  const currentImageCount = getImageCount(value);

  return (
    <div className={`${styles.wrapper} ${invalid ? styles.wrapperInvalid : ''}`}>
      <div className={styles.toolbar} role="toolbar" aria-label="Text formatting">
        <ToolBtn label="Heading 1" active={active.h1} onClick={applyHeading}>
          <span style={{ fontWeight: 700, fontSize: 13, color: 'inherit' }}>H1</span>
        </ToolBtn>
        <ToolBtn
          label="Bold"
          active={active.bold}
          onClick={() => run('bold')}
        >
          <BoldIcon />
        </ToolBtn>
        <ToolBtn
          label="Insert image"
          disabled={Boolean((maxImages && currentImageCount >= maxImages) || uploading)}
          onClick={() => fileInputRef.current?.click()}
        >
          <ImageIcon />
        </ToolBtn>
        <ToolBtn label="Quote" active={active.quote} onClick={applyQuote}>
          <QuoteIcon />
        </ToolBtn>
        <ToolBtn
          label="Bullet list"
          active={active.list}
          onClick={() => run('insertUnorderedList')}
        >
          <ListIcon />
        </ToolBtn>
        <ToolBtn label="Insert link" onClick={applyLink}>
          <LinkIcon />
        </ToolBtn>
        <input
          ref={fileInputRef}
          className={styles.fileInput}
          type="file"
          accept="image/*"
          onChange={(event) => {
            void onImageSelected(event.target.files?.[0] ?? null);
            event.target.value = '';
          }}
        />
      </div>

      <div className={styles.editorArea}>
        {uploading ? (
          <div className={styles.uploadOverlay}>Uploading image…</div>
        ) : null}

        {showPlaceholder ? (
          <div className={styles.placeholder} aria-hidden="true">
            {placeholderVariant === 'plain' ? (
              <p className={styles.phBody}>{placeholder}</p>
            ) : (
              <>
                <p className={styles.phHeading}>Beginning of Journey</p>
                <p className={styles.phBody}>
                  Write about the journey, challenges, learnings, achievements,
                  and impact created...
                </p>
                <p className={styles.phHeading}>Challenges &amp; Learnings</p>
                <p className={styles.phHeading}>Impact Created</p>
              </>
            )}
          </div>
        ) : null}

        <div
          id={editorId}
          ref={editorRef}
          className={styles.editor}
          contentEditable
          role="textbox"
          aria-multiline="true"
          aria-required={required}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          aria-label={ariaLabel}
          data-placeholder={placeholder}
          suppressContentEditableWarning
          onInput={syncFromEditor}
          onKeyDown={onEditorKeyDown}
          onPaste={onEditorPaste}
          onFocus={() => {
            setFocused(true);
            refreshActive();
          }}
          onBlur={() => {
            setFocused(false);
            syncFromEditor();
          }}
          onKeyUp={refreshActive}
          onMouseUp={refreshActive}
        />

        {maxLength || maxImages ? (
          <div className={styles.insideEditorCounter}>
            {maxLength ? (
              <span
                className={
                  currentTextLength >= maxLength
                    ? styles.counterReached
                    : undefined
                }
              >
                {currentTextLength}/{maxLength}
              </span>
            ) : null}
            {maxImages ? (
              <span
                className={
                  currentImageCount >= maxImages
                    ? styles.counterReached
                    : undefined
                }
              >
                Images: {currentImageCount}/{maxImages}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

