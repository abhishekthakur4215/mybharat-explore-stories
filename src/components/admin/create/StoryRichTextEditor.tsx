'use client';

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react';

import { buildCdnUrl } from '@/lib/api/blog-config';
import {
  containsBlockedPlainText,
  containsMarkupOrCodeContent,
  sanitizeBlogHtml,
  sanitizeInput,
} from '@/utils/sanitizeBlogHtml';

import styles from './story-rich-text-editor.module.css';

type HeadingTag = 'p' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5';

type StoryRichTextEditorProps = {
  id?: string;
  value: string;
  onChange: (html: string) => void;
  required?: boolean;
  invalid?: boolean;
  describedBy?: string;
  /** Accessible name for the editor surface */
  ariaLabel?: string;
  /**
   * `story` — multi-section journey placeholder (written stories).
   * `plain` — single placeholder string (podcast / other).
   */
  placeholderVariant?: 'story' | 'plain';
  placeholder?: string;
  maxLength?: number;
  maxImages?: number;
  /**
   * Upload pipeline for inline images (compress + S3), same as cover photo.
   * Returns a CDN-relative path; the editor inserts a full CDN URL.
   */
  uploadImage?: (file: File) => Promise<string>;
};

function BoldIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true">
      <path
        d="M4 2.5h4.2c1.9 0 3.3 1.2 3.3 2.9 0 1.1-.6 2-1.5 2.4 1.3.4 2.2 1.5 2.2 3 0 2-1.6 3.2-3.8 3.2H4V2.5Zm2.1 1.8v2.6h1.9c.9 0 1.4-.5 1.4-1.3s-.5-1.3-1.4-1.3H6.1Zm0 4.4v3h2.2c1 0 1.6-.5 1.6-1.5s-.6-1.5-1.6-1.5H6.1Z"
        fill="currentColor"
      />
    </svg>
  );
}

function ImageIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true">
      <rect x="1.5" y="2.5" width="13" height="11" rx="1.5" stroke="currentColor" strokeWidth="1.3" />
      <circle cx="5.5" cy="6" r="1.2" fill="currentColor" />
      <path
        d="m1.8 11.5 3.2-3 2.4 2.2 2-1.8 4.6 3.4"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function QuoteIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true">
      <path
        d="M3.5 11.5c1.2 0 2.2-.9 2.2-2.1S4.7 7.3 3.5 7.3 1.3 8.2 1.3 9.4c0 .4.1.8.3 1.1C1 9 1.5 6.8 4.2 5.5l.5 1c-1.4.8-1.8 2-1.8 2.9.2-.1.4-.2.6-.2Zm7 0c1.2 0 2.2-.9 2.2-2.1s-1-2.1-2.2-2.1-2.2.9-2.2 2.1c0 .4.1.8.3 1.1-.6-1.5-.1-3.7 2.6-5l.5 1c-1.4.8-1.8 2-1.8 2.9.2-.1.4-.2.6-.2Z"
        fill="currentColor"
      />
    </svg>
  );
}

function BulletListIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true">
      <path
        d="M5 4h9M5 8h9M5 12h9"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <circle cx="2.5" cy="4" r="1" fill="currentColor" />
      <circle cx="2.5" cy="8" r="1" fill="currentColor" />
      <circle cx="2.5" cy="12" r="1" fill="currentColor" />
    </svg>
  );
}

function NumberedListIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true">
      <path
        d="M6 4h8M6 8h8M6 12h8"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <text
        x="1"
        y="5.2"
        fill="currentColor"
        fontSize="5.5"
        fontFamily="sans-serif"
        fontWeight="700"
      >
        1
      </text>
      <text
        x="1"
        y="9.2"
        fill="currentColor"
        fontSize="5.5"
        fontFamily="sans-serif"
        fontWeight="700"
      >
        2
      </text>
      <text
        x="1"
        y="13.2"
        fill="currentColor"
        fontSize="5.5"
        fontFamily="sans-serif"
        fontWeight="700"
      >
        3
      </text>
    </svg>
  );
}

function LinkIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true">
      <path
        d="M7 9.2a2.8 2.8 0 0 0 4 0l1.8-1.8a2.8 2.8 0 1 0-4-4L8 4.2"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <path
        d="M9 6.8a2.8 2.8 0 0 0-4 0L3.2 8.6a2.8 2.8 0 1 0 4 4L8 11.8"
        stroke="currentColor"
        strokeWidth="1.3"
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
        if (!disabled) onClick();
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
  return text.length === 0;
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

function normalizeBlockTag(raw: string): HeadingTag {
  const tag = raw.replace(/[<>]/g, '').toLowerCase();
  if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4' || tag === 'h5') {
    return tag;
  }
  return 'p';
}

function placeCaretInNode(node: Node, offset = 0) {
  const selection = window.getSelection();
  if (!selection) return;
  const range = document.createRange();
  range.setStart(node, offset);
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
}

/**
 * Lightweight rich-text editor matching Figma Story Content toolbar.
 * Custom contentEditable + document.execCommand for headings / bold / list / quote / link / image.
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
  const focusedRef = useRef(false);
  const [focused, setFocused] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [active, setActive] = useState({
    heading: 'p' as HeadingTag,
    bold: false,
    bulletList: false,
    numberedList: false,
  });

  useEffect(() => {
    try {
      document.execCommand('defaultParagraphSeparator', false, 'p');
    } catch {
      // ignore unsupported browsers
    }
  }, []);

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    // Do not rewrite DOM while typing — that jumps the caret above the line.
    if (focusedRef.current || document.activeElement === el) return;
    const sanitized = sanitizeBlogHtml(value);
    if (el.innerHTML !== sanitized) {
      el.innerHTML = sanitized || '';
    }
  }, [value]);

  function syncFromEditor() {
    const html = editorRef.current?.innerHTML ?? '';
    const sanitized = sanitizeBlogHtml(html);
    onChange(sanitized);
    refreshActive();
  }

  function isSelectionInsideList(): boolean {
    const editor = editorRef.current;
    const selection = window.getSelection();
    if (!editor || !selection?.anchorNode) return false;
    let node: Node | null = selection.anchorNode;
    while (node && node !== editor) {
      if (node.nodeType === Node.ELEMENT_NODE) {
        const tag = (node as Element).tagName;
        if (tag === 'UL' || tag === 'OL' || tag === 'LI') return true;
      }
      node = node.parentNode;
    }
    return false;
  }

  function onEditorKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.ctrlKey && !event.metaKey) {
      // Let the browser handle new list items; only force paragraph outside lists.
      if (!isSelectionInsideList()) {
        const block = normalizeBlockTag(document.queryCommandValue('formatBlock'));
        if (
          block === 'p' ||
          block === 'h1' ||
          block === 'h2' ||
          block === 'h3' ||
          block === 'h4' ||
          block === 'h5'
        ) {
          event.preventDefault();
          document.execCommand('insertParagraph');
          syncFromEditor();
          return;
        }
      }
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
      setActive({
        heading: normalizeBlockTag(document.queryCommandValue('formatBlock')),
        bold: document.queryCommandState('bold'),
        bulletList: document.queryCommandState('insertUnorderedList'),
        numberedList: document.queryCommandState('insertOrderedList'),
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

  function applyHeading(tag: HeadingTag) {
    editorRef.current?.focus();
    document.execCommand('formatBlock', false, tag);
    syncFromEditor();
  }

  function onHeadingChange(event: ChangeEvent<HTMLSelectElement>) {
    const next = normalizeBlockTag(event.target.value);
    applyHeading(next);
  }

  function applyQuote() {
    const block = document.queryCommandValue('formatBlock');
    run('formatBlock', block === 'blockquote' ? 'p' : 'blockquote');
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

  function insertImageWithCaretAfter(src: string) {
    const editor = editorRef.current;
    if (!editor) return;

    editor.focus();

    const img = document.createElement('img');
    img.src = src;
    img.alt = '';

    const paragraph = document.createElement('p');
    paragraph.appendChild(document.createElement('br'));

    const selection = window.getSelection();
    if (selection && selection.rangeCount > 0 && editor.contains(selection.anchorNode)) {
      const range = selection.getRangeAt(0);
      range.deleteContents();
      const fragment = document.createDocumentFragment();
      fragment.appendChild(img);
      fragment.appendChild(paragraph);
      range.insertNode(fragment);
    } else {
      editor.appendChild(img);
      editor.appendChild(paragraph);
    }

    placeCaretInNode(paragraph, 0);
  }

  async function onImageSelected(file: File | null) {
    if (!file || !file.type.startsWith('image/')) return;

    const liveHtml = editorRef.current?.innerHTML ?? value;
    if (maxImages && getImageCount(liveHtml) >= maxImages) {
      window.alert(`Maximum ${maxImages} images are allowed.`);
      return;
    }

    if (!uploadImage) {
      window.alert('Image upload is not available.');
      return;
    }

    setUploadingImage(true);
    try {
      const path = await uploadImage(file);
      const cdnUrl = buildCdnUrl(path);
      insertImageWithCaretAfter(cdnUrl);
      syncFromEditor();
    } catch (error) {
      const message =
        error instanceof Error && error.message
          ? error.message
          : 'Failed to upload image. Please try again.';
      window.alert(message);
    } finally {
      setUploadingImage(false);
    }
  }

  const showPlaceholder = isEmptyHtml(value) && !focused;
  const currentTextLength = getPlainTextLength(value);
  const currentImageCount = getImageCount(value);
  const imageLimitReached = Boolean(maxImages && currentImageCount >= maxImages);

  return (
    <div className={`${styles.wrapper} ${invalid ? styles.wrapperInvalid : ''}`}>
      <div className={styles.toolbar} role="toolbar" aria-label="Text formatting">
        <label className={styles.headingSelectWrap}>
          <span className={styles.srOnly}>Heading level</span>
          <select
            className={`${styles.headingSelect} ${
              active.heading !== 'p' ? styles.headingSelectActive : ''
            }`}
            aria-label="Heading level"
            value={active.heading}
            onChange={onHeadingChange}
          >
            <option value="p">Paragraph</option>
            <option value="h1">H1</option>
            <option value="h2">H2</option>
            <option value="h3">H3</option>
            <option value="h4">H4</option>
            <option value="h5">H5</option>
          </select>
        </label>
        <ToolBtn
          label="Bold"
          active={active.bold}
          onClick={() => run('bold')}
        >
          <BoldIcon />
        </ToolBtn>
        <ToolBtn
          label={uploadingImage ? 'Uploading image' : 'Insert image'}
          disabled={uploadingImage || imageLimitReached || !uploadImage}
          onClick={() => fileInputRef.current?.click()}
        >
          <ImageIcon />
        </ToolBtn>
        <ToolBtn label="Quote" onClick={applyQuote}>
          <QuoteIcon />
        </ToolBtn>
        <ToolBtn
          label="Bullet list"
          active={active.bulletList}
          onClick={() => run('insertUnorderedList')}
        >
          <BulletListIcon />
        </ToolBtn>
        <ToolBtn
          label="Numbered list"
          active={active.numberedList}
          onClick={() => run('insertOrderedList')}
        >
          <NumberedListIcon />
        </ToolBtn>
        <ToolBtn label="Insert link" onClick={applyLink}>
          <LinkIcon />
        </ToolBtn>
        <input
          ref={fileInputRef}
          className={styles.fileInput}
          type="file"
          accept="image/*"
          disabled={uploadingImage || imageLimitReached || !uploadImage}
          onChange={(event) => {
            void onImageSelected(event.target.files?.[0] ?? null);
            event.target.value = '';
          }}
        />
      </div>

      <div className={styles.editorArea}>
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
          contentEditable={!uploadingImage}
          role="textbox"
          aria-multiline="true"
          aria-required={required}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          aria-label={ariaLabel}
          aria-busy={uploadingImage || undefined}
          data-story-rte=""
          data-placeholder={placeholder}
          suppressContentEditableWarning
          onInput={syncFromEditor}
          onKeyDown={onEditorKeyDown}
          onPaste={onEditorPaste}
          onFocus={() => {
            focusedRef.current = true;
            setFocused(true);
            refreshActive();
          }}
          onBlur={() => {
            focusedRef.current = false;
            setFocused(false);
            syncFromEditor();
          }}
          onKeyUp={refreshActive}
          onMouseUp={refreshActive}
        />
        {uploadingImage ? (
          <div className={styles.uploadOverlay} role="status" aria-live="polite">
            Uploading image…
          </div>
        ) : null}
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
