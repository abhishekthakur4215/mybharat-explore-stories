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
import { buildCdnUrl } from '@/lib/api/blogs';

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
  allowImages?: boolean;
  uploadImage?: (file: File) => Promise<string>;
};

function BoldIcon() {
  return (
    <span style={{ fontWeight: 800, fontSize: 14, fontFamily: 'serif', lineHeight: 1 }}>
      B
    </span>
  );
}

function ItalicIcon() {
  return (
    <span style={{ fontStyle: 'italic', fontWeight: 700, fontSize: 14, fontFamily: 'serif', lineHeight: 1 }}>
      I
    </span>
  );
}

function TextColorIcon({ color }: { color?: string }) {
  return (
    <span style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', lineHeight: 1 }}>
      <span style={{ fontWeight: 800, fontSize: 13, fontFamily: 'sans-serif' }}>A</span>
      <span
        style={{
          display: 'block',
          width: 14,
          height: 3,
          backgroundColor: color || '#212121',
          borderRadius: 1,
          marginTop: 1,
        }}
      />
    </span>
  );
}

function HighlightIcon({ color }: { color?: string }) {
  return (
    <span style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', lineHeight: 1 }}>
      <svg viewBox="0 0 20 20" width="13" height="13" fill="none" aria-hidden="true">
        <path
          d="M13.5 2.5l4 4-8.5 8.5H5v-4l8.5-8.5z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M11 5l4 4" stroke="currentColor" strokeWidth="1.5" />
        <path d="M3 17.5h14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      <span
        style={{
          display: 'block',
          width: 14,
          height: 3,
          backgroundColor: color || '#fef08a',
          borderRadius: 1,
          marginTop: 1,
        }}
      />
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
    .replace(/<a\b[^>]*>[\s\S]*?<\/a>/gi, 'X')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim().length;
}

export function truncateHtmlToPlainTextLength(html: string, maxLen: number): string {
  if (maxLen <= 0) return '';
  if (typeof document === 'undefined') {
    return html.slice(0, maxLen);
  }
  const temp = document.createElement('div');
  temp.innerHTML = html;

  let count = 0;
  function walk(node: Node): boolean {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent || '';
      if (count + text.length > maxLen) {
        const keepLen = Math.max(0, maxLen - count);
        node.textContent = text.slice(0, keepLen);
        count = maxLen;
        return true;
      }
      count += text.length;
      return false;
    }
    const children = Array.from(node.childNodes);
    for (const child of children) {
      if (count >= maxLen) {
        node.removeChild(child);
      } else {
        const shouldStop = walk(child);
        if (shouldStop) {
          let next = child.nextSibling;
          while (next) {
            const toRemove = next;
            next = next.nextSibling;
            node.removeChild(toRemove);
          }
          return true;
        }
      }
    }
    return false;
  }

  walk(temp);
  return temp.innerHTML;
}

function getImageCount(html: string): number {
  return (html.match(/<img\b[^>]*>/gi) || []).length;
}

const TEXT_COLORS = [
  { label: 'Dark', value: '#212121' },
  { label: 'Navy', value: '#091b5d' },
  { label: 'Orange', value: '#f15b43' },
  { label: 'Green', value: '#16a34a' },
  { label: 'Blue', value: '#2563eb' },
  { label: 'Red', value: '#dc2626' },
  { label: 'Purple', value: '#9333ea' },
  { label: 'Gold', value: '#d97706' },
];

const HIGHLIGHT_COLORS = [
  { label: 'Yellow', value: '#fef08a' },
  { label: 'Orange', value: '#ffedd5' },
  { label: 'Green', value: '#dcfce7' },
  { label: 'Blue', value: '#dbeafe' },
  { label: 'Pink', value: '#fce7f3' },
  { label: 'Purple', value: '#f3e8ff' },
];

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
  allowImages = true,
  uploadImage,
}: StoryRichTextEditorProps) {
  const autoId = useId();
  const editorId = id ?? autoId;
  const editorRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const formatControlRef = useRef<HTMLDivElement>(null);
  const textColorControlRef = useRef<HTMLDivElement>(null);
  const highlightControlRef = useRef<HTMLDivElement>(null);
  const savedSelectionRef = useRef<Range | null>(null);
  const objectUrlsRef = useRef<Set<string>>(new Set());
  const lastHtmlRef = useRef<string>('');
  const [focused, setFocused] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [formatMenuOpen, setFormatMenuOpen] = useState(false);
  const [textColorMenuOpen, setTextColorMenuOpen] = useState(false);
  const [highlightMenuOpen, setHighlightMenuOpen] = useState(false);
  const [activeTextColor, setActiveTextColor] = useState<string>('#212121');
  const [activeHighlightColor, setActiveHighlightColor] = useState<string | null>(null);
  const [active, setActive] = useState({
    p: true,
    h1: false,
    h2: false,
    h3: false,
    bold: false,
    italic: false,
    list: false,
    quote: false,
  });

  useEffect(() => {
    try {
      document.execCommand('defaultParagraphSeparator', false, 'p');
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (formatControlRef.current && !formatControlRef.current.contains(target)) {
        setFormatMenuOpen(false);
      }
      if (textColorControlRef.current && !textColorControlRef.current.contains(target)) {
        setTextColorMenuOpen(false);
      }
      if (highlightControlRef.current && !highlightControlRef.current.contains(target)) {
        setHighlightMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    const sanitized = sanitizeBlogHtml(value);
    if (sanitized === lastHtmlRef.current) return;
    if (document.activeElement === el) return;
    if (el.innerHTML !== sanitized) {
      el.innerHTML = sanitized || '';
      lastHtmlRef.current = sanitized || '';
    }
  }, [value]);

  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  function saveSelection() {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && editorRef.current) {
      const range = sel.getRangeAt(0);
      if (editorRef.current.contains(range.commonAncestorContainer)) {
        savedSelectionRef.current = range.cloneRange();
      }
    }
  }

  function restoreSelection(): Range | null {
    if (savedSelectionRef.current && editorRef.current) {
      const sel = window.getSelection();
      if (sel) {
        sel.removeAllRanges();
        sel.addRange(savedSelectionRef.current);
        return savedSelectionRef.current;
      }
    }
    return null;
  }

  function syncFromEditor() {
    let html = editorRef.current?.innerHTML ?? '';
    if (maxLength) {
      const currentLen = getPlainTextLength(html);
      if (currentLen > maxLength) {
        html = truncateHtmlToPlainTextLength(html, maxLength);
        if (editorRef.current) {
          editorRef.current.innerHTML = html;
        }
      }
    }
    const sanitized = sanitizeBlogHtml(html);
    lastHtmlRef.current = sanitized;
    onChange(sanitized);
    refreshActive();
  }

  function refreshActive() {
    try {
      const sel = window.getSelection();
      const editor = editorRef.current;
      let isH1 = false;
      let isH2 = false;
      let isH3 = false;
      let isQuote = false;
      let isList = false;

      if (sel && sel.rangeCount > 0 && editor) {
        let curr: Node | null = sel.getRangeAt(0).commonAncestorContainer;
        while (curr && curr !== editor) {
          if (curr.nodeType === Node.ELEMENT_NODE) {
            const el = curr as HTMLElement;
            const tag = el.tagName.toLowerCase();
            const headingAttr = el.getAttribute('data-heading');
            if (tag === 'h1' || headingAttr === '1') isH1 = true;
            if (tag === 'h2' || headingAttr === '2') isH2 = true;
            if (tag === 'h3' || headingAttr === '3') isH3 = true;
            if (tag === 'blockquote') isQuote = true;
            if (tag === 'ul' || tag === 'ol' || tag === 'li') isList = true;
          }
          curr = curr.parentNode;
        }
      }

      const isHeading = isH1 || isH2 || isH3;
      setActive({
        p: !isHeading && !isQuote,
        h1: isH1,
        h2: isH2,
        h3: isH3,
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        list: isList || document.queryCommandState('insertUnorderedList'),
        quote: isQuote,
      });
    } catch {
      // ignore
    }
  }

  function run(command: string, commandValue?: string) {
    editorRef.current?.focus();
    restoreSelection();
    document.execCommand(command, false, commandValue);
    syncFromEditor();
  }

  function applyFormat(tag: 'p' | 'h1' | 'h2' | 'h3') {
    setFormatMenuOpen(false);
    editorRef.current?.focus();
    const range = restoreSelection();
    const editor = editorRef.current;
    if (!editor || !range) return;

    if (!range.collapsed) {
      if (tag === 'p') {
        document.execCommand('removeFormat', false);
      } else {
        const level = tag.replace('h', '');
        const span = document.createElement('span');
        span.setAttribute('data-heading', level);
        span.className = styles[`inlineH${level}`] || '';
        try {
          span.appendChild(range.extractContents());
          range.insertNode(span);
        } catch {
          document.execCommand('formatBlock', false, tag);
        }
      }
    } else {
      document.execCommand('formatBlock', false, tag);
    }
    syncFromEditor();
  }

  function applyTextColor(color: string) {
    setTextColorMenuOpen(false);
    setActiveTextColor(color);
    editorRef.current?.focus();
    restoreSelection();
    document.execCommand('foreColor', false, color);
    syncFromEditor();
  }

  function applyHighlightColor(color: string | null) {
    setHighlightMenuOpen(false);
    setActiveHighlightColor(color);
    editorRef.current?.focus();
    restoreSelection();
    if (color) {
      document.execCommand('hiliteColor', false, color);
    } else {
      document.execCommand('removeFormat', false);
    }
    syncFromEditor();
  }

  function applyQuote() {
    editorRef.current?.focus();
    const range = restoreSelection();
    const editor = editorRef.current;
    if (!editor || !range) return;

    let curr: Node | null = range.commonAncestorContainer;
    let blockquote: HTMLElement | null = null;
    while (curr && curr !== editor) {
      if (curr.nodeType === Node.ELEMENT_NODE && (curr as HTMLElement).tagName.toLowerCase() === 'blockquote') {
        blockquote = curr as HTMLElement;
        break;
      }
      curr = curr.parentNode;
    }

    if (blockquote) {
      const p = document.createElement('p');
      while (blockquote.firstChild) {
        p.appendChild(blockquote.firstChild);
      }
      blockquote.parentNode?.replaceChild(p, blockquote);
    } else {
      document.execCommand('formatBlock', false, 'blockquote');
    }
    syncFromEditor();
  }

  function applyLink() {
    saveSelection();
    const url = window.prompt('Enter link URL');
    if (!url?.trim()) return;
    const safe = url.trim();
    if (!/^https?:\/\//i.test(safe) && !safe.startsWith('/')) {
      window.alert('Please enter a valid http(s) URL.');
      return;
    }
    restoreSelection();
    document.execCommand('createLink', false, safe);
    syncFromEditor();
  }

  function insertImageAtCursor(src: string) {
    const editor = editorRef.current;
    if (!editor) return;

    editor.focus();
    const sel = window.getSelection();
    let range = sel && sel.rangeCount > 0 ? sel.getRangeAt(0) : null;
    if (!range || !editor.contains(range.commonAncestorContainer)) {
      range = document.createRange();
      range.selectNodeContents(editor);
      range.collapse(false);
    }

    const img = document.createElement('img');
    img.src = src;
    img.alt = 'Story image';
    img.style.maxWidth = '100%';
    img.style.height = 'auto';
    img.style.borderRadius = '6px';
    img.style.margin = '12px 0';
    img.style.display = 'block';

    const nextP = document.createElement('p');
    nextP.innerHTML = '<br>';

    range.deleteContents();
    range.insertNode(nextP);
    range.insertNode(img);

    const afterRange = document.createRange();
    afterRange.setStart(nextP, 0);
    afterRange.collapse(true);
    sel?.removeAllRanges();
    sel?.addRange(afterRange);
    savedSelectionRef.current = afterRange.cloneRange();

    syncFromEditor();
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
        insertImageAtCursor(src);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Image upload failed. Please try again.';
        window.alert(msg);
      } finally {
        setUploading(false);
      }
    } else {
      const objectUrl = URL.createObjectURL(file);
      objectUrlsRef.current.add(objectUrl);
      insertImageAtCursor(objectUrl);
    }
  }

  function onEditorKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Enter') {
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0 && editorRef.current) {
        const range = sel.getRangeAt(0);
        let curr: Node | null = range.commonAncestorContainer;
        let blockquote: HTMLElement | null = null;
        let listItem: HTMLElement | null = null;
        let heading: HTMLElement | null = null;

        while (curr && curr !== editorRef.current) {
          if (curr.nodeType === Node.ELEMENT_NODE) {
            const tag = (curr as HTMLElement).tagName.toLowerCase();
            if (tag === 'blockquote') blockquote = curr as HTMLElement;
            if (tag === 'li') listItem = curr as HTMLElement;
            if (tag === 'h1' || tag === 'h2' || tag === 'h3') heading = curr as HTMLElement;
          }
          curr = curr.parentNode;
        }

        if (blockquote) {
          event.preventDefault();
          const newP = document.createElement('p');
          newP.innerHTML = '<br>';
          if (blockquote.nextSibling) {
            blockquote.parentNode?.insertBefore(newP, blockquote.nextSibling);
          } else {
            blockquote.parentNode?.appendChild(newP);
          }
          const newRange = document.createRange();
          newRange.setStart(newP, 0);
          newRange.collapse(true);
          sel.removeAllRanges();
          sel.addRange(newRange);
          syncFromEditor();
          return;
        }

        if (heading) {
          event.preventDefault();
          const newP = document.createElement('p');
          newP.innerHTML = '<br>';
          if (heading.nextSibling) {
            heading.parentNode?.insertBefore(newP, heading.nextSibling);
          } else {
            heading.parentNode?.appendChild(newP);
          }
          const newRange = document.createRange();
          newRange.setStart(newP, 0);
          newRange.collapse(true);
          sel.removeAllRanges();
          sel.addRange(newRange);
          syncFromEditor();
          return;
        }

        if (listItem && (!listItem.textContent?.trim() || listItem.innerHTML === '<br>')) {
          event.preventDefault();
          const list = listItem.parentElement;
          const newP = document.createElement('p');
          newP.innerHTML = '<br>';
          if (list && list.nextSibling) {
            list.parentNode?.insertBefore(newP, list.nextSibling);
          } else if (list) {
            list.parentNode?.appendChild(newP);
          }
          listItem.remove();
          if (list && list.children.length === 0) {
            list.remove();
          }
          const newRange = document.createRange();
          newRange.setStart(newP, 0);
          newRange.collapse(true);
          sel.removeAllRanges();
          sel.addRange(newRange);
          syncFromEditor();
          return;
        }
      }

      setTimeout(refreshActive, 0);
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

    const currentLength = getPlainTextLength(editorRef.current?.innerHTML ?? '');
    if (currentLength >= maxLength) {
      const sel = window.getSelection();
      const hasSelection = sel && !sel.isCollapsed && sel.toString().length > 0;
      if (!hasSelection) {
        event.preventDefault();
      }
    }
  }

  function onEditorPaste(event: ClipboardEvent<HTMLDivElement>) {
    const rawPlain = event.clipboardData.getData('text/plain');
    const rawHtml = event.clipboardData.getData('text/html');

    if (rawPlain && containsBlockedPlainText(rawPlain)) {
      event.preventDefault();
      return;
    }

    event.preventDefault();
    const editor = editorRef.current;
    if (!editor) return;

    editor.focus();

    let sel = window.getSelection();
    let range: Range | null =
      sel && sel.rangeCount > 0 && editor.contains(sel.getRangeAt(0).commonAncestorContainer)
        ? sel.getRangeAt(0)
        : null;

    if (!range) {
      range = restoreSelection();
    }

    if (!range) {
      range = document.createRange();
      range.selectNodeContents(editor);
      range.collapse(false);
      if (sel) {
        sel.removeAllRanges();
        sel.addRange(range);
      }
    }

    // Check if HTML clipboard has styling or rich elements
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
        rawHtml.includes('<ul') ||
        rawHtml.includes('<ol') ||
        rawHtml.includes('<li') ||
        rawHtml.includes('<img') ||
        rawHtml.includes('style='))
    ) {
      let sanitizedHtml = sanitizeBlogHtml(rawHtml);
      if (!allowImages) {
        sanitizedHtml = sanitizedHtml.replace(/<img\b[^>]*>/gi, '');
      }
      if (sanitizedHtml) {
        if (maxLength) {
          const currentLength = getPlainTextLength(editor.innerHTML ?? '');
          const available = maxLength - currentLength;
          if (available <= 0) return;
          const snippetLength = getPlainTextLength(sanitizedHtml);
          if (snippetLength > available) {
            sanitizedHtml = truncateHtmlToPlainTextLength(sanitizedHtml, available);
          }
        }

        try {
          const ok = document.execCommand('insertHTML', false, sanitizedHtml);
          if (ok) {
            syncFromEditor();
            saveSelection();
            return;
          }
        } catch {
          // Fall through to plain text
        }
      }
    }

    let sanitized = sanitizeInput(rawPlain || '');
    if (!sanitized) return;

    // Collapse double newlines added by browser when copying paragraphs
    sanitized = sanitized.replace(/\r\n/g, '\n').replace(/\n{2,}/g, '\n');

    if (maxLength) {
      const currentLength = getPlainTextLength(editor.innerHTML ?? '');
      const available = maxLength - currentLength;
      if (available <= 0) return;
      if (sanitized.length > available) {
        sanitized = sanitized.slice(0, available);
      }
    }

    try {
      const ok = document.execCommand('insertText', false, sanitized);
      if (!ok) {
        throw new Error('execCommand failed');
      }
    } catch {
      if (range) {
        range.deleteContents();
        const textNode = document.createTextNode(sanitized);
        range.insertNode(textNode);
        range.setStartAfter(textNode);
        range.collapse(true);
        if (sel) {
          sel.removeAllRanges();
          sel.addRange(range);
        }
      }
    }

    syncFromEditor();
    saveSelection();
  }

  const showPlaceholder = isEmptyHtml(value) && !focused;
  const currentTextLength = getPlainTextLength(value);
  const currentImageCount = getImageCount(value);
  const activeFormatLabel = active.h3 ? 'H3' : active.h2 ? 'H2' : active.h1 ? 'H1' : 'P';

  return (
    <div className={`${styles.wrapper} ${invalid ? styles.wrapperInvalid : ''}`}>
      <div className={styles.toolbar} role="toolbar" aria-label="Text formatting">
        {/* Paragraph & Headings dropdown */}
        <div ref={formatControlRef} className={styles.headingDropdownWrap}>
          <button
            type="button"
            className={`${styles.toolBtn} ${active.h1 || active.h2 || active.h3 ? styles.toolBtnActive : ''}`}
            aria-label="Text format (Paragraph / Headings)"
            aria-haspopup="true"
            aria-expanded={formatMenuOpen}
            onMouseDown={(event) => {
              event.preventDefault();
              saveSelection();
            }}
            onClick={() => setFormatMenuOpen((prev) => !prev)}
          >
            <span style={{ fontWeight: 700, fontSize: 13, color: 'inherit' }}>
              {activeFormatLabel}
            </span>
            <span style={{ fontSize: 9, marginLeft: 2, opacity: 0.7 }}>▼</span>
          </button>

          {formatMenuOpen ? (
            <div className={styles.headingMenu} role="menu" aria-label="Heading levels">
              <button
                type="button"
                className={`${styles.headingMenuItem} ${active.p ? styles.headingMenuItemActive : ''}`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  saveSelection();
                }}
                onClick={() => applyFormat('p')}
              >
                <span style={{ fontSize: 13, fontWeight: 400 }}>Paragraph (P)</span>
              </button>
              <button
                type="button"
                className={`${styles.headingMenuItem} ${active.h1 ? styles.headingMenuItemActive : ''}`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  saveSelection();
                }}
                onClick={() => applyFormat('h1')}
              >
                <span style={{ fontSize: 16, fontWeight: 700 }}>Heading 1 (H1)</span>
              </button>
              <button
                type="button"
                className={`${styles.headingMenuItem} ${active.h2 ? styles.headingMenuItemActive : ''}`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  saveSelection();
                }}
                onClick={() => applyFormat('h2')}
              >
                <span style={{ fontSize: 14, fontWeight: 700 }}>Heading 2 (H2)</span>
              </button>
              <button
                type="button"
                className={`${styles.headingMenuItem} ${active.h3 ? styles.headingMenuItemActive : ''}`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  saveSelection();
                }}
                onClick={() => applyFormat('h3')}
              >
                <span style={{ fontSize: 13, fontWeight: 700 }}>Heading 3 (H3)</span>
              </button>
            </div>
          ) : null}
        </div>

        {/* Bold */}
        <ToolBtn
          label="Bold"
          active={active.bold}
          onClick={() => run('bold')}
        >
          <BoldIcon />
        </ToolBtn>

        {/* Italic */}
        <ToolBtn
          label="Italic"
          active={active.italic}
          onClick={() => run('italic')}
        >
          <ItalicIcon />
        </ToolBtn>

        {/* Text Color */}
        <div ref={textColorControlRef} className={styles.headingDropdownWrap}>
          <button
            type="button"
            className={styles.toolBtn}
            aria-label="Text color"
            aria-haspopup="true"
            aria-expanded={textColorMenuOpen}
            onMouseDown={(event) => {
              event.preventDefault();
              saveSelection();
            }}
            onClick={() => setTextColorMenuOpen((prev) => !prev)}
          >
            <TextColorIcon color={activeTextColor} />
          </button>

          {textColorMenuOpen ? (
            <div className={styles.colorMenu} role="menu" aria-label="Text colors">
              <div className={styles.colorGrid}>
                {TEXT_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    title={c.label}
                    className={styles.colorSwatch}
                    style={{ backgroundColor: c.value }}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      saveSelection();
                    }}
                    onClick={() => applyTextColor(c.value)}
                  />
                ))}
              </div>
              <button
                type="button"
                className={styles.colorClearBtn}
                onMouseDown={(e) => {
                  e.preventDefault();
                  saveSelection();
                }}
                onClick={() => applyTextColor('#212121')}
              >
                Default Color
              </button>
            </div>
          ) : null}
        </div>

        {/* Highlight / Background Color */}
        <div ref={highlightControlRef} className={styles.headingDropdownWrap}>
          <button
            type="button"
            className={styles.toolBtn}
            aria-label="Text background highlight"
            aria-haspopup="true"
            aria-expanded={highlightMenuOpen}
            onMouseDown={(event) => {
              event.preventDefault();
              saveSelection();
            }}
            onClick={() => setHighlightMenuOpen((prev) => !prev)}
          >
            <HighlightIcon color={activeHighlightColor || undefined} />
          </button>

          {highlightMenuOpen ? (
            <div className={styles.colorMenu} role="menu" aria-label="Highlight colors">
              <div className={styles.colorGrid}>
                {HIGHLIGHT_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    title={c.label}
                    className={styles.colorSwatch}
                    style={{ backgroundColor: c.value }}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      saveSelection();
                    }}
                    onClick={() => applyHighlightColor(c.value)}
                  />
                ))}
              </div>
              <button
                type="button"
                className={styles.colorClearBtn}
                onMouseDown={(e) => {
                  e.preventDefault();
                  saveSelection();
                }}
                onClick={() => applyHighlightColor(null)}
              >
                No Highlight
              </button>
            </div>
          ) : null}
        </div>

        {/* Insert Image */}
        {allowImages ? (
          <ToolBtn
            label="Insert image"
            disabled={Boolean((maxImages && currentImageCount >= maxImages) || uploading)}
            onClick={() => {
              saveSelection();
              fileInputRef.current?.click();
            }}
          >
            <ImageIcon />
          </ToolBtn>
        ) : null}

        {/* Quote */}
        <ToolBtn label="Quote" active={active.quote} onClick={applyQuote}>
          <QuoteIcon />
        </ToolBtn>

        {/* Bullet list */}
        <ToolBtn
          label="Bullet list"
          active={active.list}
          onClick={() => run('insertUnorderedList')}
        >
          <ListIcon />
        </ToolBtn>

        {/* Link */}
        <ToolBtn label="Insert link" onClick={applyLink}>
          <LinkIcon />
        </ToolBtn>

        {allowImages ? (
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
        ) : null}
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
          onInput={() => {
            syncFromEditor();
            saveSelection();
          }}
          onKeyDown={onEditorKeyDown}
          onPaste={onEditorPaste}
          onClick={(event) => {
            const editor = editorRef.current;
            if (!editor) return;
            if (event.target === editor) {
              const last = editor.lastElementChild;
              if (
                !last ||
                last.tagName.toLowerCase() === 'blockquote' ||
                last.tagName.toLowerCase() === 'img' ||
                last.tagName.toLowerCase() === 'ul'
              ) {
                const p = document.createElement('p');
                p.innerHTML = '<br>';
                editor.appendChild(p);
                const sel = window.getSelection();
                if (sel) {
                  const range = document.createRange();
                  range.setStart(p, 0);
                  range.collapse(true);
                  sel.removeAllRanges();
                  sel.addRange(range);
                  savedSelectionRef.current = range.cloneRange();
                }
                syncFromEditor();
              }
            }
          }}
          onFocus={() => {
            setFocused(true);
            const editor = editorRef.current;
            if (editor && (!editor.innerHTML || editor.innerHTML === '<br>')) {
              editor.innerHTML = '<p><br></p>';
              const sel = window.getSelection();
              if (sel && editor.firstElementChild) {
                const range = document.createRange();
                range.setStart(editor.firstElementChild, 0);
                range.collapse(true);
                sel.removeAllRanges();
                sel.addRange(range);
              }
            }
            refreshActive();
            saveSelection();
          }}
          onBlur={() => {
            saveSelection();
            setFocused(false);
            syncFromEditor();
          }}
          onKeyUp={() => {
            refreshActive();
            saveSelection();
          }}
          onMouseUp={() => {
            refreshActive();
            saveSelection();
          }}
        />

        {maxLength || (allowImages && maxImages) ? (
          <div className={styles.insideEditorCounter}>
            {maxLength && currentTextLength >= maxLength ? (
              <span className={styles.limitReachedMessage}>
                Limit reached
              </span>
            ) : null}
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
            {allowImages && maxImages ? (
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
