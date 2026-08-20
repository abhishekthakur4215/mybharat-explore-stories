import type { Editor } from '@tiptap/core';
import type { Node as PMNode } from '@tiptap/pm/model';
import { Fragment } from '@tiptap/pm/model';
import { TextSelection } from '@tiptap/pm/state';

export type SavedEditorSelection = { from: number; to: number };

/** Restore focus and the last saved text selection before running a toolbar command. */
export function restoreEditorSelection(
  editor: Editor,
  saved?: SavedEditorSelection | null,
): void {
  if (saved) {
    editor.chain().focus().setTextSelection(saved).run();
  } else {
    editor.chain().focus().run();
  }
}

/** Deepest textblock (paragraph, heading, …) containing the selection anchor. */
export function textblockDepth($from: { depth: number; node: (d: number) => PMNode }) {
  for (let d = $from.depth; d > 0; d -= 1) {
    if ($from.node(d).isTextblock) return d;
  }
  return $from.depth;
}

/** First caret position inside an empty textblock nested under a list inserted at `listInsertPos`. */
export function cursorPosInInsertedEmptyList(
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

/**
 * When the selection only covers part of one or more textblocks, split at the
 * selection boundaries so block-level commands affect only the selected slice.
 */
export function isolatePartialSelectionToBlocks(editor: Editor): boolean {
  const { state } = editor;
  const { selection } = state;
  if (selection.empty) return false;

  let tr = state.tr;
  let { from, to } = selection;
  let didSplit = false;

  const trySplitAtEnd = (pos: number): void => {
    const $pos = tr.doc.resolve(pos);
    const depth = textblockDepth($pos);
    const blockEnd = $pos.end(depth);
    if (pos < blockEnd) {
      tr = tr.split(pos, depth);
      didSplit = true;
    }
  };

  const trySplitAtStart = (pos: number): void => {
    const $pos = tr.doc.resolve(pos);
    const depth = textblockDepth($pos);
    const blockStart = $pos.start(depth);
    if (pos > blockStart) {
      tr = tr.split(pos, depth);
      didSplit = true;
    }
  };

  trySplitAtEnd(to);
  from = tr.mapping.map(from);
  to = tr.mapping.map(to);
  trySplitAtStart(from);

  if (!didSplit) return false;

  from = tr.mapping.map(from);
  to = tr.mapping.map(to);
  const $from = tr.doc.resolve(from);
  const $to = tr.doc.resolve(to);
  const fromDepth = textblockDepth($from);
  const toDepth = textblockDepth($to);
  const selFrom = $from.start(fromDepth);
  const selTo = $to.end(toDepth);

  tr = tr.setSelection(
    TextSelection.create(tr.doc, selFrom, Math.min(selTo, tr.doc.content.size)),
  );
  editor.view.dispatch(tr);
  return true;
}

export function applyBlockFormatToSelection(
  editor: Editor,
  format: 'p' | 'h1' | 'h2' | 'h3',
  saved?: SavedEditorSelection | null,
): void {
  restoreEditorSelection(editor, saved);
  if (!editor.state.selection.empty) {
    isolatePartialSelectionToBlocks(editor);
  }
  const chain = editor.chain().focus();
  if (format === 'p') {
    chain.setParagraph().run();
  } else {
    chain.setHeading({ level: Number(format[1]) as 1 | 2 | 3 }).run();
  }
}

export function applyBlockquoteToSelection(
  editor: Editor,
  saved?: SavedEditorSelection | null,
): void {
  restoreEditorSelection(editor, saved);
  if (!editor.state.selection.empty) {
    isolatePartialSelectionToBlocks(editor);
  }
  editor.chain().focus().toggleBlockquote().run();
}

/**
 * List toolbar: non-empty selection isolates partial blocks then toggles list.
 * Collapsed in an empty block toggles list. Collapsed in a non-empty block
 * inserts a new empty list after that block.
 */
export function applyListToolbar(
  editor: Editor,
  ordered: boolean,
  saved?: SavedEditorSelection | null,
): void {
  restoreEditorSelection(editor, saved);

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
    isolatePartialSelectionToBlocks(editor);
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
