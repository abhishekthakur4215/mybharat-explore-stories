'use client';

/**
 * TipTap-based rich text editor with a floating formatting toolbar (bubble pill).
 * Styled with vanilla CSS for compatibility without Tailwind CSS.
 */

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import { Extension, type Editor } from '@tiptap/core';
import { Fragment, Slice, type Node as PMNode } from '@tiptap/pm/model';
import { NodeSelection, Plugin, TextSelection } from '@tiptap/pm/state';
import StarterKit from '@tiptap/starter-kit';
import { TextStyle, Color } from '@tiptap/extension-text-style';
import Highlight from '@tiptap/extension-highlight';
import Image from '@tiptap/extension-image';
import Placeholder from '@tiptap/extension-placeholder';
import clsx from 'clsx';
import DOMPurify from 'dompurify';
import {
  GripVertical,
  ImageIcon,
  Link2,
  List,
  ListOrdered,
} from 'lucide-react';
import './RichBubbleEditor.css';
import {
  isAllowedLinkHref,
  normalizeRichEditorHtmlWithDomPurify,
} from '@/utils/sanitizeBlogHtml';
import { buildCdnUrl } from '@/lib/api/blog-config';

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
              if (!attributes.color) {
                return {};
              }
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

const DEFAULT_MAX_IMAGES = 5;

export type RichBubbleEditorHandle = { toggleToolbar: () => void };

export type RichBubbleEditorProps = {
  id?: string;
  value: string;
  onChange: (html: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  error?: string;
  maxLength?: number;
  maxImages?: number;
  allowImages?: boolean;
  showListControls?: boolean;
  uploadImage?: (file: File) => Promise<string>;
  invalid?: boolean;
  describedBy?: string;
};

function textblockDepth($from: { depth: number; node: (d: number) => PMNode }) {
  for (let d = $from.depth; d > 0; d -= 1) {
    if ($from.node(d).isTextblock) return d;
  }
  return $from.depth;
}

function cursorPosInInsertedEmptyList(
  doc: PMNode,
  listInsertPos: number,
): number | null {
  const list = doc.nodeAt(listInsertPos);
  if (!list) return null;
  const n = list.type.name;
  if (n !== 'bulletList' && n !== 'orderedList') return null;
  let found: number | null = null;
  doc.nodesBetween(
    listInsertPos + 1,
    listInsertPos + list.nodeSize - 1,
    (node, pos) => {
      if (found != null) return false;
      if (node.isTextblock && node.content.size === 0) {
        found = pos + 1;
        return false;
      }
    },
  );
  return found;
}

const PLAIN_TEXT_BLOCK_SEP = '\n';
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

function applyListToolbar(editor: Editor, ordered: boolean): void {
  const listName = ordered ? 'orderedList' : 'bulletList';
  const otherList = ordered ? 'bulletList' : 'orderedList';
  const { state } = editor;
  const { selection } = state;
  const { empty } = selection;

  const runToggle = () => {
    if (ordered) editor.chain().focus().toggleOrderedList().run();
    else editor.chain().focus().toggleBulletList().run();
  };

  if (!empty) {
    runToggle();
    return;
  }

  if (editor.isActive(listName)) {
    runToggle();
    return;
  }

  if (editor.isActive(otherList)) {
    if (ordered) {
      editor.chain().focus().toggleBulletList().toggleOrderedList().run();
    } else {
      editor.chain().focus().toggleOrderedList().toggleBulletList().run();
    }
    return;
  }

  const $from = selection.$from;
  const depth = textblockDepth($from);
  const textblock = $from.node(depth);
  if (textblock.content.size === 0) {
    runToggle();
    return;
  }

  const insertPos = $from.after(depth);
  const schema = state.schema;
  const listType = ordered ? schema.nodes.orderedList : schema.nodes.bulletList;
  const listItem = schema.nodes.listItem;
  const paragraph = schema.nodes.paragraph;
  if (!listType || !listItem || !paragraph) {
    runToggle();
    return;
  }

  const emptyPara = paragraph.create();
  const item = listItem.create(null, Fragment.from(emptyPara));
  const list = listType.create(null, Fragment.from(item));
  let tr = state.tr.insert(insertPos, list);
  const caret = cursorPosInInsertedEmptyList(tr.doc, insertPos);
  if (caret != null) {
    const end = tr.doc.content.size;
    const safe = Math.max(1, Math.min(caret, end - 1));
    tr = tr.setSelection(TextSelection.create(tr.doc, safe));
  }
  editor.view.dispatch(tr);
}

const HIGHLIGHT_SWATCHES = [
  { label: 'Yellow', color: '#fef08a' },
  { label: 'Lime', color: '#d9f99d' },
  { label: 'Green', color: '#bbf7d0' },
  { label: 'Teal', color: '#99f6e4' },
  { label: 'Blue', color: '#bfdbfe' },
  { label: 'Violet', color: '#ddd6fe' },
  { label: 'Pink', color: '#fecdd3' },
  { label: 'Rose', color: '#fecaca' },
  { label: 'Orange', color: '#fed7aa' },
  { label: 'Gray', color: '#e5e7eb' },
];

const TEXT_COLOR_SWATCHES = [
  { label: 'Dark', color: '#1F1F1F' },
  { label: 'Primary', color: '#F15B43' },
  { label: 'Red', color: '#DC2626' },
  { label: 'Blue', color: '#2563EB' },
  { label: 'Green', color: '#16A34A' },
  { label: 'Purple', color: '#7C3AED' },
  { label: 'Amber', color: '#D97706' },
  { label: 'Gray', color: '#4B5563' },
  { label: 'Teal', color: '#0D9488' },
  { label: 'Pink', color: '#DB2777' },
];

const TextAlignExt = Extension.create({
  name: 'textAlign',
  addGlobalAttributes() {
    return [
      {
        types: ['paragraph', 'heading'],
        attributes: {
          textAlign: {
            default: 'left',
            parseHTML: (el) => (el as HTMLElement).style.textAlign || 'left',
            renderHTML: (attrs) =>
              attrs.textAlign && attrs.textAlign !== 'left'
                ? { style: `text-align: ${attrs.textAlign}` }
                : {},
          },
        },
      },
    ];
  },
});

const AlignableImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      align: {
        default: 'left',
        parseHTML: (element) => {
          const className = (element as HTMLElement).className || '';
          if (className.includes('rich-bubble-img--center')) return 'center';
          if (className.includes('rich-bubble-img--right')) return 'right';
          return 'left';
        },
        renderHTML: (attributes) => {
          const align =
            attributes.align === 'center' || attributes.align === 'right'
              ? attributes.align
              : 'left';
          return {
            class: `rich-bubble-img rich-bubble-img--${align}`,
          };
        },
      },
    };
  },
});

function ToolbarBtn({
  title,
  active,
  onClick,
  children,
}: {
  title: string;
  active?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-pressed={active}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={clsx(
        'rich-editor-btn',
        active && 'rich-editor-btn-active',
      )}
    >
      {children}
    </button>
  );
}

export const RichBubbleEditor = forwardRef<
  RichBubbleEditorHandle,
  RichBubbleEditorProps
>(function RichBubbleEditor(
  {
    id,
    value,
    onChange,
    onBlur,
    placeholder = 'Write a short description...',
    error,
    maxLength,
    maxImages: maxImagesProp,
    allowImages = true,
    showListControls = true,
    uploadImage,
    invalid,
    describedBy,
  },
  ref,
) {
  const maxImages =
    maxImagesProp ?? (allowImages ? DEFAULT_MAX_IMAGES : undefined);
  const [toolbarOpen, setToolbarOpen] = useState(false);
  const [highlightOpen, setHighlightOpen] = useState(false);
  const [textColorOpen, setTextColorOpen] = useState(false);
  const [preferredImageAlign, setPreferredImageAlign] = useState<
    'left' | 'center' | 'right'
  >('left');
  const [announce, setAnnounce] = useState('');
  const [drag, setDrag] = useState({ x: 0, y: 0 });
  const [uploadingImage, setUploadingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const lastSelectionRef = useRef<{ from: number; to: number } | null>(null);
  const dragSession = useRef({
    active: false,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
  });
  const announceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastEmittedHtmlRef = useRef<string | undefined>(undefined);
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
        ? [
            AlignableImage.configure({
              inline: true,
              allowBase64: false,
            }),
          ]
        : []),
      Placeholder.configure({ placeholder }),
      TextAlignExt,
      maxLengthGuard,
      maxImagesGuard,
      noImagesGuard,
    ],
    [
      allowImages,
      placeholder,
      maxLengthGuard,
      maxImagesGuard,
      noImagesGuard,
    ],
  );

  const editor = useEditor({
    immediatelyRender: false,
    extensions,
    content: '',
    editorProps: {
      attributes: {
        role: 'textbox',
        'aria-multiline': 'true',
        ...(id ? { id } : {}),
        class:
          'rich-bubble-prose min-h-[110px] px-4 py-3 text-[14px] leading-relaxed text-[#1F1F1F] outline-none',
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
        const pasteSlice = slice;
        const pasteImages = countImagesInSlice(pasteSlice);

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
              `You already have the maximum of ${imageCap} images. The content was not added.`,
            );
            return true;
          }
          if (pasteImages > room) {
            announceUserRef.current(
              `This content includes ${pasteImages} images, but only ${room} more can be added. The content was not added.`,
            );
            return true;
          }
          const previewTr = view.state.tr.replaceSelection(pasteSlice);
          if (countImagesInDoc(previewTr.doc) > imageCap) {
            announceUserRef.current(
              `This content exceeds the maximum of ${imageCap} images. The content was not added.`,
            );
            return true;
          }
        }

        if (!maxLength) return false;

        const currentLen = plainTextLen(view.state.doc);
        if (currentLen >= maxLength) return true;

        const fullTr = view.state.tr.replaceSelection(pasteSlice);
        if (plainTextLen(fullTr.doc) <= maxLength) return false;

        let target = maxLength - currentLen;
        for (let attempt = 0; attempt < 6; attempt += 1) {
          if (target <= 0) return true;
          const truncated = truncateFragmentToTextLen(pasteSlice.content, target);
          if (truncated.size === 0) return true;
          const newSlice = new Slice(truncated, pasteSlice.openStart, 0);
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
    onUpdate: ({ editor }) => {
      const html = editor.getHTML();
      lastEmittedHtmlRef.current = html;
      onChange(html);
    },
    onBlur: () => onBlur?.(),
  });

  useEffect(() => {
    if (!editor) return;
    const onSel = () => {
      const { from, to } = editor.state.selection;
      lastSelectionRef.current = { from, to };
      if (editor.isActive('image')) {
        const imageAlign =
          (editor.getAttributes('image').align as
            | 'left'
            | 'center'
            | 'right') || 'left';
        setPreferredImageAlign(imageAlign);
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
    const incoming = normalizeRichEditorHtmlWithDomPurify(
      value || '',
      DOMPurify,
    );
    if (incoming === editor.getHTML()) return;
    editor.commands.setContent(incoming, { emitUpdate: false });
  }, [value, editor]);

  useEffect(() => {
    if (!toolbarOpen) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("[data-rich-editor-toggle='true']")) return;
      if (containerRef.current?.contains(e.target as Node)) return;
      setToolbarOpen(false);
      setHighlightOpen(false);
      setTextColorOpen(false);
    };
    document.addEventListener('mousedown', onDown, true);
    return () => document.removeEventListener('mousedown', onDown, true);
  }, [toolbarOpen]);

  useEffect(
    () => () => {
      if (announceTimerRef.current) clearTimeout(announceTimerRef.current);
    },
    [],
  );

  const toggleToolbar = useCallback(() => {
    if (!editor) return;
    setToolbarOpen((prev) => {
      if (prev) {
        setHighlightOpen(false);
        setTextColorOpen(false);
        return false;
      }
      setDrag({ x: 0, y: 0 });
      return true;
    });
  }, [editor]);

  useImperativeHandle(ref, () => ({ toggleToolbar }), [toggleToolbar]);

  const onGripPointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragSession.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      originX: drag.x,
      originY: drag.y,
    };
  };

  const onGripPointerMove = (e: React.PointerEvent) => {
    if (!dragSession.current.active) return;
    setDrag({
      x: dragSession.current.originX + (e.clientX - dragSession.current.startX),
      y: dragSession.current.originY + (e.clientY - dragSession.current.startY),
    });
  };

  const onGripPointerUp = (e: React.PointerEvent) => {
    if (!dragSession.current.active) return;
    dragSession.current.active = false;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  };

  const insertUploadedImage = useCallback(
    async (file: File) => {
      if (!editor || !uploadImage) return;
      setUploadingImage(true);
      announceUser('Uploading image…');
      try {
        const path = await uploadImage(file);
        const src = buildCdnUrl(path);
        const saved = lastSelectionRef.current;
        if (saved) editor.chain().focus().setTextSelection(saved).run();
        else editor.chain().focus().run();
        editor
          .chain()
          .focus()
          .setImage({ src, alt: file.name })
          .updateAttributes('image', { align: preferredImageAlign })
          .run();
        const { from } = editor.state.selection;
        if (from > 0) {
          editor.commands.setNodeSelection(from - 1);
        }
        setAnnounce('');
        if (announceTimerRef.current) clearTimeout(announceTimerRef.current);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Image upload failed. Please try again.';
        announceUser(msg);
      } finally {
        setUploadingImage(false);
      }
    },
    [editor, preferredImageAlign, uploadImage, announceUser],
  );

  const onPickImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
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

  const onSetLink = () => {
    if (!editor) return;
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
    editor
      .chain()
      .focus()
      .extendMarkRange('link')
      .setLink({ href: trimmed })
      .run();
  };

  const isImageSelected = editor?.isActive('image') ?? false;
  const currentImageAlign = isImageSelected
    ? (editor?.getAttributes('image').align as string | undefined) || 'left'
    : undefined;
  const applyAlign = (align: 'left' | 'center' | 'right') => {
    if (!editor) return;
    setPreferredImageAlign(align);
    if (editor.isActive('image')) {
      editor.chain().focus().updateAttributes('image', { align }).run();
      return;
    }
    editor
      .chain()
      .focus()
      .updateAttributes('paragraph', { textAlign: align })
      .run();
  };

  const charCount = editor ? plainTextLen(editor.state.doc) : 0;
  const imageCount = editor ? countImagesInDoc(editor.state.doc) : 0;

  const highlightAttrs = editor?.getAttributes('highlight') ?? {};
  const highlightToolbarSwatch =
    editor?.isActive('highlight') &&
    typeof highlightAttrs.color === 'string' &&
    highlightAttrs.color
      ? highlightAttrs.color
      : '#ffffff';

  const textStyleAttrs = editor?.getAttributes('textStyle') ?? {};
  const currentColorSwatch =
    typeof textStyleAttrs.color === 'string' && textStyleAttrs.color
      ? textStyleAttrs.color
      : '#1F1F1F';

  const toolbar =
    editor && toolbarOpen ? (
      <div
        ref={toolbarRef}
        className="rich-editor-toolbar-pill"
        style={{ transform: `translate(${drag.x}px, ${drag.y}px)` }}
        onMouseDown={(e) => e.preventDefault()}
      >
        <button
          type="button"
          title="Move toolbar"
          aria-label="Move toolbar"
          className="rich-editor-grip"
          onPointerDown={onGripPointerDown}
          onPointerMove={onGripPointerMove}
          onPointerUp={onGripPointerUp}
          onPointerCancel={onGripPointerUp}
        >
          <GripVertical style={{ width: 16, height: 16 }} aria-hidden />
        </button>
        <ToolbarBtn
          title="Bold"
          active={editor.isActive('bold')}
          onClick={() => editor.chain().focus().toggleBold().run()}
        >
          B
        </ToolbarBtn>
        <ToolbarBtn
          title="Italic"
          active={editor.isActive('italic')}
          onClick={() => editor.chain().focus().toggleItalic().run()}
        >
          <span style={{ fontStyle: 'italic' }}>I</span>
        </ToolbarBtn>
        <ToolbarBtn
          title="Underline"
          active={editor.isActive('underline')}
          onClick={() => editor.chain().focus().toggleUnderline?.().run()}
        >
          <span style={{ textDecoration: 'underline' }}>U</span>
        </ToolbarBtn>
        <ToolbarBtn
          title="Strikethrough"
          active={editor.isActive('strike')}
          onClick={() => editor.chain().focus().toggleStrike().run()}
        >
          <span style={{ textDecoration: 'line-through' }}>S</span>
        </ToolbarBtn>
        {showListControls && (
          <>
            <ToolbarBtn
              title="Bullet list"
              active={editor.isActive('bulletList')}
              onClick={() => applyListToolbar(editor, false)}
            >
              <List style={{ width: 16, height: 16 }} aria-hidden />
            </ToolbarBtn>
            <ToolbarBtn
              title="Numbered list"
              active={editor.isActive('orderedList')}
              onClick={() => applyListToolbar(editor, true)}
            >
              <ListOrdered style={{ width: 16, height: 16 }} aria-hidden />
            </ToolbarBtn>
          </>
        )}
        <div className="rich-editor-highlight-wrapper">
          <ToolbarBtn
            title="Highlight"
            active={editor.isActive('highlight')}
            onClick={() => {
              setHighlightOpen((o) => !o);
              setTextColorOpen(false);
            }}
          >
            <span
              className="rich-editor-highlight-swatch"
              style={{ backgroundColor: highlightToolbarSwatch }}
              aria-hidden
            />
            <span style={{ marginLeft: 2, fontSize: 10 }}>▾</span>
          </ToolbarBtn>
          {highlightOpen && (
            <div
              className="rich-editor-highlight-menu"
              onMouseDown={(e) => e.preventDefault()}
            >
              {HIGHLIGHT_SWATCHES.map(({ label, color }) => (
                <button
                  key={color}
                  type="button"
                  title={label}
                  className="rich-editor-highlight-item"
                  style={{ backgroundColor: color }}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    editor.chain().focus().toggleHighlight({ color }).run();
                    setHighlightOpen(false);
                  }}
                />
              ))}
              <button
                type="button"
                title="Remove highlight"
                className="rich-editor-highlight-clear"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  editor.chain().focus().unsetHighlight().run();
                  setHighlightOpen(false);
                }}
              >
                Clear
              </button>
            </div>
          )}
        </div>

        {/* Text Color Swatch Menu */}
        <div className="rich-editor-highlight-wrapper">
          <ToolbarBtn
            title="Text color"
            active={editor.isActive('textStyle')}
            onClick={() => {
              setTextColorOpen((o) => !o);
              setHighlightOpen(false);
            }}
          >
            <span
              style={{
                fontSize: 14,
                fontWeight: 700,
                textDecoration: 'underline',
                textDecorationColor: currentColorSwatch,
                color: currentColorSwatch,
              }}
            >
              A
            </span>
            <span style={{ marginLeft: 2, fontSize: 10 }}>▾</span>
          </ToolbarBtn>
          {textColorOpen && (
            <div
              className="rich-editor-highlight-menu"
              onMouseDown={(e) => e.preventDefault()}
            >
              {TEXT_COLOR_SWATCHES.map(({ label, color }) => (
                <button
                  key={color}
                  type="button"
                  title={label}
                  className="rich-editor-highlight-item"
                  style={{ backgroundColor: color }}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    const saved = lastSelectionRef.current;
                    if (saved && saved.from !== saved.to) {
                      editor.chain().focus().setTextSelection(saved).setColor(color).run();
                    } else {
                      editor.chain().focus().setColor(color).run();
                    }
                    setTextColorOpen(false);
                  }}
                />
              ))}
              <label
                className="rich-editor-color-picker-row"
                title="Custom color"
                onMouseDown={(e) => e.stopPropagation()}
              >
                <span style={{ fontSize: 11, color: '#555' }}>Custom</span>
                <input
                  type="color"
                  className="rich-editor-color-input"
                  defaultValue={currentColorSwatch}
                  onChange={(ev) => {
                    const color = ev.target.value;
                    const saved = lastSelectionRef.current;
                    if (saved && saved.from !== saved.to) {
                      editor.chain().focus().setTextSelection(saved).setColor(color).run();
                    } else {
                      editor.chain().focus().setColor(color).run();
                    }
                  }}
                />
              </label>
              <button
                type="button"
                title="Remove text color"
                className="rich-editor-highlight-clear"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  editor.chain().focus().unsetColor().run();
                  setTextColorOpen(false);
                }}
              >
                Clear color
              </button>
            </div>
          )}
        </div>

        <ToolbarBtn
          title="Align left"
          active={
            isImageSelected
              ? currentImageAlign === 'left'
              : editor.getAttributes('paragraph').textAlign === 'left' ||
                !editor.getAttributes('paragraph').textAlign
          }
          onClick={() => applyAlign('left')}
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <line x1="3" y1="6" x2="21" y2="6" />
            <line x1="3" y1="12" x2="15" y2="12" />
            <line x1="3" y1="18" x2="18" y2="18" />
          </svg>
        </ToolbarBtn>
        <ToolbarBtn
          title="Align center"
          active={
            isImageSelected
              ? currentImageAlign === 'center'
              : editor.getAttributes('paragraph').textAlign === 'center'
          }
          onClick={() => applyAlign('center')}
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <line x1="3" y1="6" x2="21" y2="6" />
            <line x1="6" y1="12" x2="18" y2="12" />
            <line x1="4" y1="18" x2="20" y2="18" />
          </svg>
        </ToolbarBtn>
        <ToolbarBtn
          title="Align right"
          active={
            isImageSelected
              ? currentImageAlign === 'right'
              : editor.getAttributes('paragraph').textAlign === 'right'
          }
          onClick={() => applyAlign('right')}
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <line x1="3" y1="6" x2="21" y2="6" />
            <line x1="9" y1="12" x2="21" y2="12" />
            <line x1="6" y1="18" x2="21" y2="18" />
          </svg>
        </ToolbarBtn>
        <ToolbarBtn
          title="Link"
          active={editor.isActive('link')}
          onClick={onSetLink}
        >
          <Link2 style={{ width: 16, height: 16 }} aria-hidden />
        </ToolbarBtn>
        {allowImages && uploadImage && (
          <ToolbarBtn
            title="Insert image"
            onClick={() => fileInputRef.current?.click()}
          >
            <ImageIcon style={{ width: 16, height: 16 }} aria-hidden />
          </ToolbarBtn>
        )}
      </div>
    ) : null;

  return (
    <div
      ref={containerRef}
      className={clsx(
        'rich-editor-container',
        (error || invalid) && 'rich-editor-container-error',
      )}
    >
      <span className="rich-editor-sr-only" role="status" aria-live="polite">
        {announce}
      </span>
      {allowImages && uploadImage && (
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="rich-editor-hidden-input"
          aria-hidden
          tabIndex={-1}
          onChange={onPickImage}
        />
      )}
      <EditorContent editor={editor} />
      {uploadingImage && (
        <div className="rich-editor-announce">
          Uploading image…
        </div>
      )}
      {announce && (
        <div className="rich-editor-announce">
          {announce}
        </div>
      )}
      {(maxLength || maxImages) && (
        <div className="rich-editor-footer">
          {maxLength && (
            <span
              className={clsx(
                charCount >= maxLength && 'rich-editor-char-over',
              )}
            >
              {charCount}/{maxLength}
            </span>
          )}
          {maxImages && (
            <span
              className={clsx(
                imageCount >= maxImages && 'rich-editor-char-over',
              )}
            >
              Images: {imageCount}/{maxImages}
            </span>
          )}
        </div>
      )}
      {toolbarOpen && (
        <div className="rich-editor-toolbar-overlay">
          {toolbar}
        </div>
      )}
    </div>
  );
});

RichBubbleEditor.displayName = 'RichBubbleEditor';
export default RichBubbleEditor;
