'use client';

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Color } from '@tiptap/extension-color';
import Highlight from '@tiptap/extension-highlight';
import Image from '@tiptap/extension-image';
import Placeholder from '@tiptap/extension-placeholder';
import { TextStyle } from '@tiptap/extension-text-style';
import { Extension, type Editor } from '@tiptap/core';
import { Fragment, Slice, type Node as PMNode } from '@tiptap/pm/model';
import { NodeSelection, Plugin } from '@tiptap/pm/state';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import DOMPurify from 'dompurify';

import { buildCdnUrl } from '@/lib/api/blogs';
import {
  applyBlockFormatToSelection,
  applyBlockquoteToSelection,
  applyListToolbar,
  restoreEditorSelection,
} from '@/lib/editor/storyRichTextCommands';
import {
  sanitizePastedHtml,
  stripPasteFormatting,
} from '@/lib/editor/sanitizePastedHtml';
import {
  prepareIncomingEditorHtml,
  toTruncatedParagraph,
} from '@/lib/editor/prepareIncomingEditorHtml';
import {
  isAllowedLinkHref,
  normalizeRichEditorHtmlWithDomPurify,
} from '@/utils/sanitizeBlogHtml';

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
  /** When false, bullet/numbered list controls are hidden (e.g. author bio). */
  showListControls?: boolean;
  /**
   * `full` — headings, color, highlight, quote, lists, link, images.
   * `minimal` — bold, italic, text color, background highlight, and link (author bio).
   */
  toolbarMode?: 'full' | 'minimal';
  uploadImage?: (file: File) => Promise<string>;
  /** Called once when the TipTap editor instance is ready (useful in tests). */
  onEditorCreate?: (editor: Editor) => void;
};

const DEFAULT_MAX_IMAGES = 5;
const PLAIN_TEXT_BLOCK_SEP = '\n';

const DEFAULT_TEXT_COLOR = '#212121';

const HIGHLIGHT_COLORS = [
  { label: 'Yellow', value: '#fef08a' },
  { label: 'Lime', value: '#d9f99d' },
  { label: 'Green', value: '#bbf7d0' },
  { label: 'Teal', value: '#99f6e4' },
  { label: 'Blue', value: '#bfdbfe' },
  { label: 'Violet', value: '#ddd6fe' },
  { label: 'Pink', value: '#fecdd3' },
  { label: 'Rose', value: '#fecaca' },
  { label: 'Orange', value: '#fed7aa' },
  { label: 'Gray', value: '#e5e7eb' },
];

const BlogTextColor = Color.extend({
  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          color: {
            default: null,
            parseHTML: (element) => {
              const el = element as HTMLElement;
              const fromData = el
                .getAttribute('data-text-color')
                ?.replace(/['"]+/g, '')
                .trim();
              if (fromData) return fromData;
              const styleAttr = el.getAttribute('style');
              if (styleAttr) {
                const decls = styleAttr
                  .split(';')
                  .map((s) => s.trim())
                  .filter(Boolean);
                for (let i = decls.length - 1; i >= 0; i -= 1) {
                  const parts = decls[i].split(':');
                  if (parts.length >= 2) {
                    const prop = parts[0].trim().toLowerCase();
                    const val = parts.slice(1).join(':').trim();
                    if (prop === 'color') {
                      return val.replace(/['"]+/g, '');
                    }
                  }
                }
              }
              return el.style.color?.replace(/['"]+/g, '') ?? null;
            },
            renderHTML: (attributes) => {
              if (!attributes.color) return {};
              return {
                style: `color: ${attributes.color}`,
                'data-text-color': attributes.color,
              };
            },
          },
        },
      },
    ];
  },
});

function plainTextLen(node: PMNode): number {
  return node.textBetween(0, node.content.size, PLAIN_TEXT_BLOCK_SEP).length;
}

function countImagesInDoc(doc: PMNode): number {
  let n = 0;
  doc.descendants((node) => {
    if (node.type.name === 'image') n += 1;
  });
  return n;
}

function countImagesInFragment(frag: Fragment): number {
  let n = 0;
  frag.forEach((node) => {
    if (node.type.name === 'image') n += 1;
    if (node.content.size > 0) n += countImagesInFragment(node.content);
  });
  return n;
}

function countImagesInSlice(slice: Slice): number {
  return countImagesInFragment(slice.content);
}

function truncateFragmentToTextLen(
  content: Fragment,
  maxTextLen: number,
): Fragment {
  if (maxTextLen <= 0) return Fragment.empty;
  const sepLen = PLAIN_TEXT_BLOCK_SEP.length;
  let acc = 0;
  let cut = -1;
  let firstLeafPassed = false;
  const walk = (frag: Fragment, fragStart: number): boolean => {
    let pos = fragStart;
    for (let i = 0; i < frag.childCount; i += 1) {
      if (cut !== -1) return true;
      const node = frag.child(i);
      if (node.isText) {
        const len = node.text?.length ?? 0;
        if (acc + len >= maxTextLen) {
          cut = pos + (maxTextLen - acc);
          return true;
        }
        acc += len;
        pos += len;
        firstLeafPassed = true;
      } else if (node.isLeaf) {
        pos += node.nodeSize;
        firstLeafPassed = true;
      } else {
        if (firstLeafPassed && node.isBlock) {
          if (acc + sepLen > maxTextLen) {
            cut = pos;
            return true;
          }
          acc += sepLen;
        }
        const stopped = walk(node.content, pos + 1);
        if (stopped) return true;
        pos += node.nodeSize;
      }
    }
    return false;
  };
  walk(content, 0);
  if (cut === -1) return content;
  return content.cut(0, cut);
}

function isEmptyHtml(html: string): boolean {
  const text = html
    .replace(/<br\s*\/?>/gi, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .trim();
  return text.length === 0 && !/<img\b[^>]*>/i.test(html);
}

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
      <path d="M7 6h9M7 10h9M7 14h9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="3.5" cy="6" r="1.2" fill="currentColor" />
      <circle cx="3.5" cy="10" r="1.2" fill="currentColor" />
      <circle cx="3.5" cy="14" r="1.2" fill="currentColor" />
    </svg>
  );
}

function OrderedListIcon() {
  return (
    <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
      <path d="M7 6h9M7 10h9M7 14h9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <text x="1.5" y="7.5" fontSize="5" fill="currentColor" fontWeight="700">
        1
      </text>
      <text x="1.5" y="11.5" fontSize="5" fill="currentColor" fontWeight="700">
        2
      </text>
      <text x="1.5" y="15.5" fontSize="5" fill="currentColor" fontWeight="700">
        3
      </text>
    </svg>
  );
}

function LinkIcon() {
  return (
    <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
      <path d="M8.5 11.5a3.5 3.5 0 0 0 5 0l2-2a3.5 3.5 0 1 0-5-5L9 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M11.5 8.5a3.5 3.5 0 0 0-5 0l-2 2a3.5 3.5 0 1 0 5 5L11 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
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
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

export function StoryRichTextEditor({
  id,
  value,
  onChange,
  required,
  invalid = false,
  describedBy,
  ariaLabel,
  placeholderVariant = 'story',
  placeholder = 'Write your story...',
  maxLength,
  maxImages: maxImagesProp,
  allowImages = true,
  showListControls = true,
  toolbarMode = 'full',
  uploadImage,
  onEditorCreate,
}: StoryRichTextEditorProps) {
  const fallbackId = useId();
  const editorId = id ?? fallbackId;
  const isMinimalToolbar = toolbarMode === 'minimal';
  const maxImages =
    maxImagesProp ?? (allowImages ? DEFAULT_MAX_IMAGES : undefined);

  const [focused, setFocused] = useState(false);
  const [formatMenuOpen, setFormatMenuOpen] = useState(false);
  const [highlightMenuOpen, setHighlightMenuOpen] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [announce, setAnnounce] = useState('');

  const formatControlRef = useRef<HTMLDivElement>(null);
  const highlightControlRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const lastEmittedHtmlRef = useRef<string | undefined>(undefined);
  const lastSelectionRef = useRef<{ from: number; to: number } | null>(null);
  /** Snapshot taken on toolbar mousedown before focus can leave the editor. */
  const toolbarSelectionRef = useRef<{ from: number; to: number } | null>(null);
  const announceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const maxLengthRef = useRef(maxLength);
  const maxImagesRef = useRef(maxImages);
  const allowImagesRef = useRef(allowImages);

  const announceUser = useCallback((message: string) => {
    setAnnounce(message);
    if (announceTimerRef.current) clearTimeout(announceTimerRef.current);
    announceTimerRef.current = setTimeout(() => setAnnounce(''), 4000);
  }, []);
  const announceUserRef = useRef(announceUser);

  useEffect(() => {
    maxLengthRef.current = maxLength;
    maxImagesRef.current = maxImages;
    allowImagesRef.current = allowImages;
    announceUserRef.current = announceUser;
  }, [maxLength, maxImages, allowImages, announceUser]);

  const noImagesGuard = useMemo(
    () =>
      Extension.create({
        name: 'noImagesGuard',
        addProseMirrorPlugins() {
          return [
            new Plugin({
              filterTransaction: (tr) => {
                if (allowImagesRef.current || !tr.docChanged) return true;
                return countImagesInDoc(tr.doc) === 0;
              },
            }),
          ];
        },
      }),
    [],
  );

  const maxLengthGuard = useMemo(
    () =>
      Extension.create({
        name: 'maxLengthGuard',
        addProseMirrorPlugins() {
          return [
            new Plugin({
              filterTransaction: (tr) => {
                const cap = maxLengthRef.current;
                if (!cap || !tr.docChanged) return true;
                return plainTextLen(tr.doc) <= cap;
              },
            }),
          ];
        },
      }),
    [],
  );

  const maxImagesGuard = useMemo(
    () =>
      Extension.create({
        name: 'maxImagesGuard',
        addProseMirrorPlugins() {
          return [
            new Plugin({
              filterTransaction: (tr) => {
                const cap = maxImagesRef.current;
                if (!cap || !tr.docChanged) return true;
                return countImagesInDoc(tr.doc) <= cap;
              },
            }),
          ];
        },
      }),
    [],
  );

  const extensions = useMemo(
    () => [
      StarterKit.configure({
        link: {
          openOnClick: false,
          HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' },
          validate: isAllowedLinkHref,
        },
      }),
      TextStyle,
      BlogTextColor,
      Highlight.configure({ multicolor: true }),
      ...(allowImages
        ? [Image.configure({ inline: true, allowBase64: false })]
        : []),
      Placeholder.configure({ placeholder: '' }),
      maxLengthGuard,
      maxImagesGuard,
      noImagesGuard,
    ],
    [allowImages, maxLengthGuard, maxImagesGuard, noImagesGuard],
  );

  const editor = useEditor({
    immediatelyRender: false,
    extensions,
    content: '',
    editorProps: {
      attributes: {
        id: editorId,
        role: 'textbox',
        'aria-multiline': 'true',
        class: styles.editor,
        'data-story-rte': 'true',
        ...(required ? { 'aria-required': 'true' } : {}),
        ...(invalid ? { 'aria-invalid': 'true' } : {}),
        ...(ariaLabel ? { 'aria-label': ariaLabel } : {}),
        ...(describedBy ? { 'aria-describedby': describedBy } : {}),
      },
      handleClickOn: (view, _pos, node, nodePos, event, direct) => {
        if (!direct || node.type.name !== 'image') return false;
        event.preventDefault();
        const tr = view.state.tr.setSelection(
          NodeSelection.create(view.state.doc, nodePos),
        );
        view.dispatch(tr);
        return true;
      },
      transformPastedHTML: (html) => sanitizePastedHtml(html),
      transformPasted: (slice) => stripPasteFormatting(slice),
      handleTextInput: (view, from, to, text) => {
        if (!maxLength) return false;
        const currentLen = plainTextLen(view.state.doc);
        const replacedLen = view.state.doc.textBetween(
          from,
          to,
          PLAIN_TEXT_BLOCK_SEP,
        ).length;
        if (currentLen - replacedLen + text.length > maxLength) return true;
        return false;
      },
      handleKeyDown: (view, event) => {
        if (!maxLength) return false;
        if (event.key !== 'Enter') return false;
        if (event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) {
          return false;
        }
        const currentLen = plainTextLen(view.state.doc);
        if (currentLen + PLAIN_TEXT_BLOCK_SEP.length > maxLength) {
          event.preventDefault();
          return true;
        }
        return false;
      },
      handlePaste: (view, _event, slice) => {
        const pasteImages = countImagesInSlice(slice);
        if (!allowImagesRef.current && pasteImages > 0) {
          announceUserRef.current(
            'Images are not allowed here. The content was not added.',
          );
          return true;
        }
        const imageCap = maxImagesRef.current;
        if (imageCap && allowImagesRef.current && pasteImages > 0) {
          const currentImages = countImagesInDoc(view.state.doc);
          const room = imageCap - currentImages;
          if (room <= 0) {
            announceUserRef.current(
              `You already have the maximum of ${imageCap} images.`,
            );
            return true;
          }
          if (pasteImages > room) {
            announceUserRef.current(
              `This content includes ${pasteImages} images, but only ${room} more can be added.`,
            );
            return true;
          }
        }
        if (!maxLength) return false;
        const currentLen = plainTextLen(view.state.doc);
        if (currentLen >= maxLength) return true;
        const fullTr = view.state.tr.replaceSelection(slice);
        if (plainTextLen(fullTr.doc) <= maxLength) return false;
        let target = maxLength - currentLen;
        for (let attempt = 0; attempt < 6; attempt += 1) {
          if (target <= 0) return true;
          const truncated = truncateFragmentToTextLen(slice.content, target);
          if (truncated.size === 0) return true;
          const newSlice = new Slice(truncated, slice.openStart, 0);
          const tr = view.state.tr.replaceSelection(newSlice);
          const newLen = plainTextLen(tr.doc);
          if (newLen <= maxLength) {
            view.dispatch(tr.scrollIntoView());
            return true;
          }
          target -= newLen - maxLength;
        }
        return true;
      },
    },
    onUpdate: ({ editor: ed }) => {
      const html = ed.getHTML();
      lastEmittedHtmlRef.current = html;
      onChange(html);
    },
    onCreate: ({ editor: ed }) => {
      onEditorCreate?.(ed);
    },
    onFocus: () => setFocused(true),
    onBlur: () => setFocused(false),
  });

  useEffect(() => {
    if (!editor) return;
    const onSel = () => {
      const { from, to, empty } = editor.state.selection;
      // While focused, always track the live selection (collapsed or not).
      if (editor.isFocused) {
        lastSelectionRef.current = { from, to };
        return;
      }
      // After blur (e.g. clicking the toolbar), do not overwrite a meaningful
      // saved range with a collapsed cursor that jumped to another block.
      if (!empty) {
        lastSelectionRef.current = { from, to };
      }
    };
    editor.on('selectionUpdate', onSel);
    return () => {
      editor.off('selectionUpdate', onSel);
    };
  }, [editor]);

  useEffect(() => {
    if (!editor) return;
    if (value === lastEmittedHtmlRef.current) return;
    try {
      const sanitized = normalizeRichEditorHtmlWithDomPurify(
        value || '',
        DOMPurify,
      );
      const incoming = prepareIncomingEditorHtml(sanitized, {
        maxLength,
        allowImages,
      });
      if (incoming === editor.getHTML()) return;
      editor.commands.setContent(incoming, { emitUpdate: false });
      if (incoming && editor.isEmpty) {
        editor.commands.setContent(
          toTruncatedParagraph(incoming, maxLength),
          { emitUpdate: false },
        );
      }
      lastEmittedHtmlRef.current = editor.getHTML();
    } catch {
      // Keep the current document so a bad payload cannot unmount the field.
    }
  }, [value, editor, maxLength, allowImages]);

  useEffect(() => {
    const closeMenus = (event: MouseEvent) => {
      const target = event.target as Node;
      if (formatControlRef.current?.contains(target)) return;
      if (highlightControlRef.current?.contains(target)) return;
      setFormatMenuOpen(false);
      setHighlightMenuOpen(false);
    };
    document.addEventListener('mousedown', closeMenus);
    return () => document.removeEventListener('mousedown', closeMenus);
  }, []);

  useEffect(
    () => () => {
      if (announceTimerRef.current) clearTimeout(announceTimerRef.current);
    },
    [],
  );

  const insertUploadedImage = useCallback(
    async (file: File) => {
      if (!editor || !uploadImage) return;
      setUploadingImage(true);
      announceUser('Uploading image…');
      try {
        const path = await uploadImage(file);
        const src = buildCdnUrl(path);
        const saved = toolbarSelectionRef.current ?? lastSelectionRef.current;
        if (saved) editor.chain().focus().setTextSelection(saved).run();
        else editor.chain().focus().run();
        editor.chain().focus().setImage({ src, alt: file.name }).run();
        setAnnounce('');
        if (announceTimerRef.current) clearTimeout(announceTimerRef.current);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Image upload failed. Please try again.';
        announceUser(msg);
      } finally {
        setUploadingImage(false);
      }
    },
    [editor, uploadImage, announceUser],
  );

  const onPickImage = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !editor) return;
    if (maxImages && countImagesInDoc(editor.state.doc) >= maxImages) {
      announceUser(`You can add at most ${maxImages} images.`);
      return;
    }
    if (!file.type.startsWith('image/')) {
      announceUser('Please choose an image file.');
      return;
    }
    void insertUploadedImage(file);
  };

  /** Prefer the toolbar mousedown snapshot over the last selectionUpdate value. */
  const getSavedSelection = () =>
    toolbarSelectionRef.current ?? lastSelectionRef.current;

  const captureToolbarSelection = () => {
    if (!editor?.isFocused) return;
    const { from, to } = editor.state.selection;
    toolbarSelectionRef.current = { from, to };
    lastSelectionRef.current = { from, to };
  };

  const applyFormat = (tag: 'p' | 'h1' | 'h2' | 'h3') => {
    if (!editor) return;
    applyBlockFormatToSelection(editor, tag, getSavedSelection());
    setFormatMenuOpen(false);
  };

  const applyLink = () => {
    if (!editor) return;
    restoreEditorSelection(editor, getSavedSelection());
    const prev = editor.getAttributes('link').href as string | undefined;
    const url = window.prompt('Link URL', prev || 'https://');
    if (url === null) return;
    const trimmed = url.trim();
    if (trimmed === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }
    if (!isAllowedLinkHref(trimmed)) {
      announceUser('Only http(s) and mailto links are allowed.');
      return;
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: trimmed }).run();
  };

  const active = {
    p: editor?.isActive('paragraph') && !editor.isActive('heading') ? true : false,
    h1: editor?.isActive('heading', { level: 1 }) ?? false,
    h2: editor?.isActive('heading', { level: 2 }) ?? false,
    h3: editor?.isActive('heading', { level: 3 }) ?? false,
    bold: editor?.isActive('bold') ?? false,
    italic: editor?.isActive('italic') ?? false,
    quote: editor?.isActive('blockquote') ?? false,
    bulletList: editor?.isActive('bulletList') ?? false,
    orderedList: editor?.isActive('orderedList') ?? false,
    link: editor?.isActive('link') ?? false,
  };

  const highlightAttrs = editor?.getAttributes('highlight') ?? {};
  const activeHighlightColor =
    editor?.isActive('highlight') && typeof highlightAttrs.color === 'string'
      ? highlightAttrs.color
      : undefined;
  const textStyleAttrs = editor?.getAttributes('textStyle') ?? {};
  const activeTextColor =
    typeof textStyleAttrs.color === 'string' ? textStyleAttrs.color : undefined;

  const activeFormatLabel = active.h3 ? 'H3' : active.h2 ? 'H2' : active.h1 ? 'H1' : 'P';
  const currentTextLength =
    useEditorState({
      editor,
      selector: ({ editor: ed }) => (ed ? plainTextLen(ed.state.doc) : 0),
    }) ?? 0;
  const currentImageCount =
    useEditorState({
      editor,
      selector: ({ editor: ed }) => (ed ? countImagesInDoc(ed.state.doc) : 0),
    }) ?? 0;
  const showPlaceholder = isEmptyHtml(value) && !focused;

  return (
    <div
      className={`ux4g-textarea ${
        isMinimalToolbar ? 'ux4g-textarea-sm' : ''
      } ${styles.ux4gShell} ${invalid ? 'ux4g-textarea-error' : ''}`}
    >
      <div
        className={`${styles.wrapper} ${
          isMinimalToolbar ? styles.wrapperField : ''
        }`}
      >
      <span className={styles.srOnly} role="status" aria-live="polite">
        {announce}
      </span>

      <div
        className={isMinimalToolbar ? styles.toolbarField : styles.toolbar}
        role="toolbar"
        aria-label="Text formatting"
        onMouseDownCapture={captureToolbarSelection}
      >
        {!isMinimalToolbar ? (
          <div ref={formatControlRef} className={styles.headingDropdownWrap}>
            <button
              type="button"
              className={`${styles.toolBtn} ${
                active.h1 || active.h2 || active.h3 ? styles.toolBtnActive : ''
              }`}
              aria-label="Text format (Paragraph / Headings)"
              aria-haspopup="true"
              aria-expanded={formatMenuOpen}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                setFormatMenuOpen((prev) => !prev);
                setHighlightMenuOpen(false);
              }}
            >
              <span style={{ fontWeight: 700, fontSize: 13, color: 'inherit' }}>
                {activeFormatLabel}
              </span>
              <span style={{ fontSize: 9, marginLeft: 2, opacity: 0.7 }}>▼</span>
            </button>
            {formatMenuOpen ? (
              <div className={styles.headingMenu} role="menu" aria-label="Heading levels">
                {(['p', 'h1', 'h2', 'h3'] as const).map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    className={`${styles.headingMenuItem} ${
                      active[tag] ? styles.headingMenuItemActive : ''
                    }`}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => applyFormat(tag)}
                  >
                    <span style={{ fontSize: tag === 'h1' ? 16 : tag === 'h2' ? 14 : 13, fontWeight: tag === 'p' ? 400 : 700 }}>
                      {tag === 'p' ? 'Paragraph (P)' : `Heading ${tag[1]} (${tag.toUpperCase()})`}
                    </span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        <ToolBtn
          label="Bold"
          active={active.bold}
          onClick={() => {
            if (!editor) return;
            restoreEditorSelection(editor, getSavedSelection());
            editor.chain().focus().toggleBold().run();
          }}
        >
          <BoldIcon />
        </ToolBtn>
        <ToolBtn
          label="Italic"
          active={active.italic}
          onClick={() => {
            if (!editor) return;
            restoreEditorSelection(editor, getSavedSelection());
            editor.chain().focus().toggleItalic().run();
          }}
        >
          <ItalicIcon />
        </ToolBtn>

        <label
          className={styles.colorLabel}
          title="Text color"
          onMouseDown={(event) => event.preventDefault()}
        >
          <span className={styles.srOnly}>Text color</span>
          <TextColorIcon color={activeTextColor} />
          <input
            type="color"
            className={styles.colorInput}
            value={activeTextColor || DEFAULT_TEXT_COLOR}
            aria-label="Text color"
            onChange={(event) => {
              if (!editor) return;
              restoreEditorSelection(editor, getSavedSelection());
              editor.chain().focus().setColor(event.target.value).run();
            }}
          />
        </label>

        <div ref={highlightControlRef} className={styles.headingDropdownWrap}>
          <button
            type="button"
            className={styles.toolBtn}
            aria-label="Text background highlight"
            aria-haspopup="true"
            aria-expanded={highlightMenuOpen}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              setHighlightMenuOpen((prev) => !prev);
              setFormatMenuOpen(false);
            }}
          >
            <HighlightIcon color={activeHighlightColor} />
          </button>
          {highlightMenuOpen ? (
            <div className={styles.highlightMenu} role="menu" aria-label="Highlight colors">
              <div className={styles.highlightGrid}>
                {HIGHLIGHT_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    title={c.label}
                    className={styles.highlightSwatch}
                    style={{ backgroundColor: c.value }}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      if (!editor) return;
                      restoreEditorSelection(editor, getSavedSelection());
                      editor.chain().focus().toggleHighlight({ color: c.value }).run();
                      setHighlightMenuOpen(false);
                    }}
                  />
                ))}
              </div>
              <button
                type="button"
                className={styles.highlightClearBtn}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  if (!editor) return;
                  restoreEditorSelection(editor, getSavedSelection());
                  editor.chain().focus().unsetHighlight().run();
                  setHighlightMenuOpen(false);
                }}
              >
                Clear
              </button>
            </div>
          ) : null}
        </div>

        {!isMinimalToolbar ? (
          <>
            {allowImages ? (
              <ToolBtn
                label="Insert image"
                disabled={Boolean((maxImages && currentImageCount >= maxImages) || uploadingImage)}
                onClick={() => fileInputRef.current?.click()}
              >
                <ImageIcon />
              </ToolBtn>
            ) : null}

            <ToolBtn
              label="Quote"
              active={active.quote}
              onClick={() =>
                editor && applyBlockquoteToSelection(editor, getSavedSelection())
              }
            >
              <QuoteIcon />
            </ToolBtn>

            {showListControls ? (
              <>
                <ToolBtn
                  label="Bullet list"
                  active={active.bulletList}
                  onClick={() =>
                    editor && applyListToolbar(editor, false, getSavedSelection())
                  }
                >
                  <ListIcon />
                </ToolBtn>

                <ToolBtn
                  label="Numbered list"
                  active={active.orderedList}
                  onClick={() =>
                    editor && applyListToolbar(editor, true, getSavedSelection())
                  }
                >
                  <OrderedListIcon />
                </ToolBtn>
              </>
            ) : null}
          </>
        ) : null}

        <ToolBtn label="Insert link" active={active.link} onClick={applyLink}>
          <LinkIcon />
        </ToolBtn>

        {!isMinimalToolbar && allowImages ? (
          <input
            ref={fileInputRef}
            className={styles.fileInput}
            type="file"
            accept="image/*"
            onChange={onPickImage}
          />
        ) : null}
      </div>

      <div className={styles.editorArea}>
        {uploadingImage ? (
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

        <EditorContent editor={editor} />
      </div>

      {maxLength || (allowImages && maxImages) ? (
        <div className={styles.insideEditorCounter}>
          {maxLength && currentTextLength >= maxLength ? (
            <span className={styles.limitReachedMessage}>Limit reached</span>
          ) : null}
          {maxLength ? (
            <span
              className={
                currentTextLength >= maxLength ? styles.counterReached : undefined
              }
            >
              {currentTextLength}/{maxLength}
            </span>
          ) : null}
          {allowImages && maxImages ? (
            <span
              className={
                currentImageCount >= maxImages ? styles.counterReached : undefined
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
