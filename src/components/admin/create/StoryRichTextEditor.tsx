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

/**
 * Rich Text Editor matching the Figma UI for Story Content.
 * Features top-left formatting toolbar (P/H1/H2/H3, Bold, Italic, Text Color, Highlight, Image, Quote, List, Link).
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
  const lastHtmlRef = useRef<string>('');
  const savedSelectionRef = useRef<Range | null>(null);

  const [focused, setFocused] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [formatMenuOpen, setFormatMenuOpen] = useState(false);
  const formatControlRef = useRef<HTMLDivElement>(null);

  const [textColorMenuOpen, setTextColorMenuOpen] = useState(false);
  const textColorControlRef = useRef<HTMLDivElement>(null);
  const [activeTextColor, setActiveTextColor] = useState('#212121');

  const [highlightMenuOpen, setHighlightMenuOpen] = useState(false);
  const highlightControlRef = useRef<HTMLDivElement>(null);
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

  // Close menus on outside click
  useEffect(() => {
    function onPointerDown(e: MouseEvent) {
      const target = e.target as Node;
      if (formatMenuOpen && formatControlRef.current && !formatControlRef.current.contains(target)) {
        setFormatMenuOpen(false);
      }
      if (textColorMenuOpen && textColorControlRef.current && !textColorControlRef.current.contains(target)) {
        setTextColorMenuOpen(false);
      }
      if (highlightMenuOpen && highlightControlRef.current && !highlightControlRef.current.contains(target)) {
        setHighlightMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [formatMenuOpen, textColorMenuOpen, highlightMenuOpen]);

  useEffect(() => {
    try {
      document.execCommand('defaultParagraphSeparator', false, 'p');
    } catch {
      // ignore
    }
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
    const editor = editorRef.current;
    if (sel && sel.rangeCount > 0 && editor) {
      const range = sel.getRangeAt(0);
      if (editor.contains(range.commonAncestorContainer)) {
        savedSelectionRef.current = range.cloneRange();
      }
    }
  }

  function getOrRestoreSelection(): Range | null {
    const sel = window.getSelection();
    const editor = editorRef.current;
    if (sel && sel.rangeCount > 0 && editor) {
      const range = sel.getRangeAt(0);
      if (editor.contains(range.commonAncestorContainer)) {
        savedSelectionRef.current = range.cloneRange();
        return range;
      }
    }
    if (savedSelectionRef.current && editor?.contains(savedSelectionRef.current.commonAncestorContainer)) {
      if (sel) {
        sel.removeAllRanges();
        sel.addRange(savedSelectionRef.current);
      }
      return savedSelectionRef.current;
    }
    return null;
  }

  function syncFromEditor() {
    const html = editorRef.current?.innerHTML ?? '';
    const sanitized = sanitizeBlogHtml(html);
    lastHtmlRef.current = sanitized;
    onChange(sanitized);
    refreshActive();
  }

  function insertImageAtCursor(src: string) {
    const editor = editorRef.current;
    if (!editor) return;

    editor.focus();
    const range = getOrRestoreSelection();

    const img = document.createElement('img');
    img.src = src;
    img.alt = 'Uploaded story image';

    const p = document.createElement('p');
    p.innerHTML = '<br>';

    if (!range || !editor.contains(range.commonAncestorContainer)) {
      editor.appendChild(img);
      editor.appendChild(p);
    } else {
      if (!range.collapsed) {
        range.collapse(false);
      }
      range.insertNode(p);
      range.insertNode(img);
    }

    const sel = window.getSelection();
    const newRange = document.createRange();
    newRange.setStart(p, 0);
    newRange.collapse(true);
    sel?.removeAllRanges();
    sel?.addRange(newRange);
    savedSelectionRef.current = newRange.cloneRange();

    syncFromEditor();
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

  function getAllBlockquotesInRange(range: Range, editor: HTMLElement): HTMLElement[] {
    const blockquotes: HTMLElement[] = [];

    function checkNode(node: Node | null) {
      let curr = node;
      while (curr && curr !== editor) {
        if (
          curr.nodeType === Node.ELEMENT_NODE &&
          (curr as HTMLElement).tagName.toLowerCase() === 'blockquote'
        ) {
          const bq = curr as HTMLElement;
          if (!blockquotes.includes(bq)) {
            blockquotes.push(bq);
          }
        }
        curr = curr.parentNode;
      }
    }

    checkNode(range.startContainer);
    checkNode(range.endContainer);
    checkNode(range.commonAncestorContainer);

    if (range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE) {
      (range.commonAncestorContainer as HTMLElement)
        .querySelectorAll('blockquote')
        .forEach((bq) => {
          if (!blockquotes.includes(bq)) {
            blockquotes.push(bq);
          }
        });
    }

    return blockquotes;
  }

  function refreshActive() {
    try {
      const formatBlock = document.queryCommandValue('formatBlock')?.toLowerCase();
      const sel = window.getSelection();
      const editor = editorRef.current;
      let isBlockquote = formatBlock === 'blockquote';
      let isH1 = formatBlock === 'h1';
      let isH2 = formatBlock === 'h2';
      let isH3 = formatBlock === 'h3';
      let isP = !isH1 && !isH2 && !isH3 && !isBlockquote;

      if (sel && sel.rangeCount > 0 && editor) {
        const range = sel.getRangeAt(0);
        if (editor.contains(range.commonAncestorContainer)) {
          if (!isBlockquote) {
            isBlockquote = getAllBlockquotesInRange(range, editor).length > 0;
          }

          let curr: Node | null = range.commonAncestorContainer;
          while (curr && curr !== editor) {
            if (curr.nodeType === Node.ELEMENT_NODE) {
              const h = (curr as HTMLElement).getAttribute('data-heading');
              if (h === 'h1') { isH1 = true; isP = false; }
              if (h === 'h2') { isH2 = true; isP = false; }
              if (h === 'h3') { isH3 = true; isP = false; }
            }
            curr = curr.parentNode;
          }
        }
      }

      setActive({
        p: isP,
        h1: isH1,
        h2: isH2,
        h3: isH3,
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        list: document.queryCommandState('insertUnorderedList'),
        quote: isBlockquote,
      });
    } catch {
      // ignore
    }
  }

  function run(command: string, commandValue?: string) {
    editorRef.current?.focus();
    document.execCommand(command, false, commandValue);
    syncFromEditor();
  }

  function isolateLineAtRange(range: Range, editor: HTMLElement): HTMLElement | null {
    let curr: Node | null = range.commonAncestorContainer;
    let block: HTMLElement | null = null;
    while (curr && curr !== editor) {
      if (
        curr.nodeType === Node.ELEMENT_NODE &&
        /^(p|h1|h2|h3|h4|h5|h6|div)$/i.test((curr as HTMLElement).tagName)
      ) {
        block = curr as HTMLElement;
        break;
      }
      curr = curr.parentNode;
    }

    if (!block || block === editor) return null;

    if (block.querySelectorAll('br').length > 0) {
      const lines = block.innerHTML.split(/<br\s*\/?>/gi);
      if (lines.length > 1) {
        const parent = block.parentNode;
        if (parent) {
          const fragments: HTMLElement[] = [];
          const tag = block.tagName.toLowerCase();
          for (const line of lines) {
            const el = document.createElement(tag === 'div' ? 'p' : tag);
            el.innerHTML = line || '<br>';
            parent.insertBefore(el, block);
            fragments.push(el);
          }
          block.remove();

          const selText = range.toString().trim();
          if (selText) {
            for (const frag of fragments) {
              if (frag.textContent?.includes(selText)) {
                return frag;
              }
            }
          }
          return fragments[fragments.length - 1] || null;
        }
      }
    }

    return block;
  }

  function applyFormat(format: 'p' | 'h1' | 'h2' | 'h3') {
    setFormatMenuOpen(false);
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();

    const range = getOrRestoreSelection();
    if (!range || !editor.contains(range.commonAncestorContainer)) return;

    const sizeMap = {
      p: '14px',
      h1: '22px',
      h2: '20px',
      h3: '18px',
    };

    if (!range.collapsed) {
      let curr: Node | null = range.commonAncestorContainer;
      let headingSpan: HTMLElement | null = null;
      while (curr && curr !== editor) {
        if (
          curr.nodeType === Node.ELEMENT_NODE &&
          (curr as HTMLElement).getAttribute('data-heading')
        ) {
          headingSpan = curr as HTMLElement;
          break;
        }
        curr = curr.parentNode;
      }

      if (headingSpan) {
        if (format === 'p' || headingSpan.getAttribute('data-heading') === format) {
          const parent = headingSpan.parentNode;
          if (parent) {
            while (headingSpan.firstChild) {
              parent.insertBefore(headingSpan.firstChild, headingSpan);
            }
            headingSpan.remove();
          }
        } else {
          headingSpan.setAttribute('data-heading', format);
          headingSpan.className = `heading-${format}`;
          headingSpan.style.fontSize = sizeMap[format];
        }
      } else if (format !== 'p') {
        const span = document.createElement('span');
        span.setAttribute('data-heading', format);
        span.className = `heading-${format}`;
        span.style.fontSize = sizeMap[format];
        span.style.lineHeight = '1.3';

        const contents = range.extractContents();
        span.appendChild(contents);
        range.insertNode(span);

        const sel = window.getSelection();
        if (sel) {
          const newRange = document.createRange();
          newRange.selectNodeContents(span);
          sel.removeAllRanges();
          sel.addRange(newRange);
          savedSelectionRef.current = newRange.cloneRange();
        }
      }
    } else {
      const targetBlock = isolateLineAtRange(range, editor);
      if (targetBlock) {
        const currentTag = targetBlock.tagName.toLowerCase();
        const newTag = currentTag === format ? 'p' : format;

        const newBlock = document.createElement(newTag);
        while (targetBlock.firstChild) {
          newBlock.appendChild(targetBlock.firstChild);
        }
        targetBlock.parentNode?.replaceChild(newBlock, targetBlock);

        const sel = window.getSelection();
        if (sel) {
          const newRange = document.createRange();
          newRange.selectNodeContents(newBlock);
          newRange.collapse(false);
          sel.removeAllRanges();
          sel.addRange(newRange);
          savedSelectionRef.current = newRange.cloneRange();
        }
      } else {
        run('formatBlock', format);
      }
    }

    syncFromEditor();
  }

  function applyQuote() {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();

    const range = getOrRestoreSelection();
    if (!range || !editor.contains(range.commonAncestorContainer)) return;

    const blockquotes = getAllBlockquotesInRange(range, editor);

    if (blockquotes.length > 0) {
      for (const bq of blockquotes) {
        const parent = bq.parentNode;
        if (parent) {
          while (bq.firstChild) {
            parent.insertBefore(bq.firstChild, bq);
          }
          bq.remove();
        }
      }
    } else {
      let block: HTMLElement | null = null;
      let curr: Node | null = range.commonAncestorContainer;
      while (curr && curr !== editor) {
        if (curr.nodeType === Node.ELEMENT_NODE && curr.parentNode === editor) {
          block = curr as HTMLElement;
          break;
        }
        curr = curr.parentNode;
      }

      if (block) {
        const bq = document.createElement('blockquote');
        block.parentNode?.insertBefore(bq, block);
        bq.appendChild(block);
      } else {
        document.execCommand('formatBlock', false, 'blockquote');
      }
    }

    syncFromEditor();
  }

  function applyTextColor(color: string) {
    setTextColorMenuOpen(false);
    setActiveTextColor(color);
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();

    const range = getOrRestoreSelection();
    if (!range || !editor.contains(range.commonAncestorContainer)) return;

    if (!range.collapsed) {
      const span = document.createElement('span');
      span.setAttribute('data-text-color', color);
      span.style.color = color;

      const contents = range.extractContents();
      span.appendChild(contents);
      range.insertNode(span);

      const sel = window.getSelection();
      if (sel) {
        const newRange = document.createRange();
        newRange.selectNodeContents(span);
        sel.removeAllRanges();
        sel.addRange(newRange);
        savedSelectionRef.current = newRange.cloneRange();
      }
    } else {
      document.execCommand('styleWithCSS', false, 'true');
      document.execCommand('foreColor', false, color);
    }
    syncFromEditor();
  }

  function applyHighlightColor(color: string | null) {
    setHighlightMenuOpen(false);
    setActiveHighlightColor(color);
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();

    const range = getOrRestoreSelection();
    if (!range || !editor.contains(range.commonAncestorContainer)) return;

    if (!color) {
      let curr: Node | null = range.commonAncestorContainer;
      while (curr && curr !== editor) {
        if (curr.nodeType === Node.ELEMENT_NODE && (curr as HTMLElement).tagName.toLowerCase() === 'mark') {
          const parent = curr.parentNode;
          if (parent) {
            while (curr.firstChild) {
              parent.insertBefore(curr.firstChild, curr);
            }
            (curr as HTMLElement).remove();
          }
          break;
        }
        curr = curr.parentNode;
      }
    } else if (!range.collapsed) {
      const mark = document.createElement('mark');
      mark.setAttribute('data-color', color);
      mark.style.backgroundColor = color;
      mark.style.color = 'inherit';
      mark.style.padding = '0 2px';
      mark.style.borderRadius = '2px';

      const contents = range.extractContents();
      mark.appendChild(contents);
      range.insertNode(mark);

      const sel = window.getSelection();
      if (sel) {
        const newRange = document.createRange();
        newRange.selectNodeContents(mark);
        sel.removeAllRanges();
        sel.addRange(newRange);
        savedSelectionRef.current = newRange.cloneRange();
      }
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

    const range = getOrRestoreSelection();
    const sel = window.getSelection();

    if (range && !range.collapsed) {
      document.execCommand('createLink', false, safe);
    } else {
      const targetRange =
        range ||
        (editorRef.current &&
          (function () {
            const r = document.createRange();
            r.selectNodeContents(editorRef.current);
            r.collapse(false);
            return r;
          })());

      if (targetRange) {
        const link = document.createElement('a');
        link.href = safe;
        link.textContent = safe;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        targetRange.insertNode(link);

        if (sel) {
          const newRange = document.createRange();
          newRange.setStartAfter(link);
          newRange.collapse(true);
          sel.removeAllRanges();
          sel.addRange(newRange);
          savedSelectionRef.current = newRange.cloneRange();
        }
      }
    }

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
            className={`${styles.toolBtn} ${
              active.h1 || active.h2 || active.h3 ? styles.toolBtnActive : ''
            }`}
            aria-label="Text format options"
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
          </button>

          {formatMenuOpen ? (
            <div className={styles.headingMenu} role="menu" aria-label="Text format levels">
              <button
                type="button"
                className={`${styles.headingMenuItem} ${
                  active.p ? styles.headingMenuItemActive : ''
                }`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  saveSelection();
                }}
                onClick={() => applyFormat('p')}
              >
                <span>Paragraph (P)</span>
              </button>
              <button
                type="button"
                className={`${styles.headingMenuItem} ${
                  active.h1 ? styles.headingMenuItemActive : ''
                }`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  saveSelection();
                }}
                onClick={() => applyFormat('h1')}
              >
                <span style={{ fontWeight: 700, fontSize: 14 }}>Heading 1 (H1)</span>
              </button>
              <button
                type="button"
                className={`${styles.headingMenuItem} ${
                  active.h2 ? styles.headingMenuItemActive : ''
                }`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  saveSelection();
                }}
                onClick={() => applyFormat('h2')}
              >
                <span style={{ fontWeight: 600, fontSize: 13 }}>Heading 2 (H2)</span>
              </button>
              <button
                type="button"
                className={`${styles.headingMenuItem} ${
                  active.h3 ? styles.headingMenuItemActive : ''
                }`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  saveSelection();
                }}
                onClick={() => applyFormat('h3')}
              >
                <span style={{ fontWeight: 600, fontSize: 12 }}>Heading 3 (H3)</span>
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

        {maxLength || maxImages ? (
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
