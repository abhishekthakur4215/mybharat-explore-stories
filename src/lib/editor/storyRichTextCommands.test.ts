import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';

import {
  applyBlockFormatToSelection,
  applyBlockquoteToSelection,
  applyListToolbar,
  restoreEditorSelection,
} from './storyRichTextCommands';

const PARAGRAPH_HTML =
  '<p>First sentence. Second sentence.</p>';

function createTestEditor(content = PARAGRAPH_HTML): Editor {
  const element = document.createElement('div');
  document.body.appendChild(element);
  return new Editor({
    element,
    extensions: [StarterKit],
    content,
  });
}

function findTextRange(editor: Editor, text: string): { from: number; to: number } {
  let from = -1;
  let to = -1;
  editor.state.doc.descendants((node, pos) => {
    if (from >= 0) return false;
    if (node.isText && node.text?.includes(text)) {
      const idx = node.text.indexOf(text);
      from = pos + idx;
      to = from + text.length;
      return false;
    }
  });
  if (from < 0) throw new Error(`Text not found: ${text}`);
  return { from, to };
}

function selectSubstring(editor: Editor, text: string): { from: number; to: number } {
  const range = findTextRange(editor, text);
  editor.commands.setTextSelection(range);
  return range;
}

describe('storyRichTextCommands', () => {
  let editor: Editor;

  afterEach(() => {
    editor?.destroy();
    document.body.innerHTML = '';
  });

  it('applies bullet list only to a partial paragraph selection', () => {
    editor = createTestEditor();
    const saved = selectSubstring(editor, 'Second sentence.');

    applyListToolbar(editor, false, saved);

    const html = editor.getHTML();
    expect(html).toContain('First sentence.');
    expect(html).toContain('<ul>');
    expect(html).toContain('Second sentence.');
    expect(html).toMatch(/<p>First sentence\./);
  });

  it('applies blockquote only to a partial paragraph selection', () => {
    editor = createTestEditor();
    const saved = selectSubstring(editor, 'Second sentence.');

    applyBlockquoteToSelection(editor, saved);

    const html = editor.getHTML();
    expect(html).toContain('<blockquote>');
    expect(html).toContain('Second sentence.');
    expect(html).toMatch(/<p>First sentence\./);
    expect(html).not.toMatch(/<blockquote>[\s\S]*First sentence/);
  });

  it('applies H1 only to a partial paragraph selection', () => {
    editor = createTestEditor();
    const saved = selectSubstring(editor, 'Second sentence.');

    applyBlockFormatToSelection(editor, 'h1', saved);

    const html = editor.getHTML();
    expect(html).toContain('<h1>Second sentence.</h1>');
    expect(html).toMatch(/<p>First sentence\./);
  });

  it('wraps a fully selected paragraph in blockquote', () => {
    editor = createTestEditor('<p>Whole paragraph.</p>');
    const saved = selectSubstring(editor, 'Whole paragraph.');

    applyBlockquoteToSelection(editor, saved);

    expect(editor.getHTML()).toContain('<blockquote><p>Whole paragraph.</p></blockquote>');
  });

  it('converts a fully selected paragraph to H2', () => {
    editor = createTestEditor('<p>Whole paragraph.</p>');
    const saved = selectSubstring(editor, 'Whole paragraph.');

    applyBlockFormatToSelection(editor, 'h2', saved);

    expect(editor.getHTML()).toContain('<h2>Whole paragraph.</h2>');
  });

  it('inserts a new bullet list after a non-empty paragraph when the cursor is collapsed', () => {
    editor = createTestEditor('<p>Keep this paragraph.</p>');
    const { from } = findTextRange(editor, 'Keep');
    editor.commands.setTextSelection(from + 4);

    applyListToolbar(editor, false, { from: from + 4, to: from + 4 });

    const html = editor.getHTML();
    expect(html).toContain('<p>Keep this paragraph.</p>');
    expect(html).toContain('<ul>');
  });

  it('restores a saved selection before applying block formatting', () => {
    editor = createTestEditor();
    const saved = selectSubstring(editor, 'Second sentence.');

    editor.commands.setTextSelection(1);
    expect(editor.state.selection.from).toBe(1);

    applyBlockFormatToSelection(editor, 'h3', saved);

    expect(editor.getHTML()).toContain('<h3>Second sentence.</h3>');
    expect(editor.getHTML()).toMatch(/<p>First sentence\./);
  });

  it('restores saved selection via restoreEditorSelection', () => {
    editor = createTestEditor();
    const saved = selectSubstring(editor, 'Second sentence.');

    editor.commands.setTextSelection(1);
    restoreEditorSelection(editor, saved);

    expect(editor.state.selection.from).toBe(saved.from);
    expect(editor.state.selection.to).toBe(saved.to);
  });

  it('applies H2 to paragraph 1 when cursor has drifted to paragraph 4', () => {
    const line = 'Basic information required to create the story.';
    editor = createTestEditor(
      `<p>${line}</p><p>${line}</p><p>${line}</p><h2>${line}</h2>`,
    );

    // Select the first paragraph text only.
    const firstRange = findNthTextRange(editor, line, 0);
    editor.commands.setTextSelection(firstRange);

    // Simulate stale cursor on the fourth (already-H2) block.
    const fourthRange = findNthTextRange(editor, line, 3);
    editor.commands.setTextSelection(fourthRange.from);

    applyBlockFormatToSelection(editor, 'h2', firstRange);

    const html = editor.getHTML();
    // First block becomes H2; fourth stays H2 (unchanged by this action).
    expect(html.startsWith(`<h2>${line}</h2>`)).toBe(true);
    expect(html).toContain(`<p>${line}</p><p>${line}</p><h2>${line}</h2>`);
  });

  it('applies blockquote to paragraph 1 when cursor has drifted elsewhere', () => {
    const line = 'Basic information required to create the story.';
    editor = createTestEditor(
      `<p>${line}</p><p>${line}</p><p>${line}</p><h2>${line}</h2>`,
    );

    const firstRange = findNthTextRange(editor, line, 0);
    editor.commands.setTextSelection(firstRange);

    const fourthRange = findNthTextRange(editor, line, 3);
    editor.commands.setTextSelection(fourthRange.from);

    applyBlockquoteToSelection(editor, firstRange);

    const html = editor.getHTML();
    expect(html).toMatch(
      new RegExp(`^<blockquote><p>${escapeRegExp(line)}</p></blockquote>`),
    );
    expect(html).toContain(`<h2>${line}</h2>`);
  });

  it('applies bullet list to paragraph 1 when cursor has drifted elsewhere', () => {
    const line = 'Basic information required to create the story.';
    editor = createTestEditor(
      `<p>${line}</p><p>${line}</p><p>${line}</p><h2>${line}</h2>`,
    );

    const firstRange = findNthTextRange(editor, line, 0);
    editor.commands.setTextSelection(firstRange);

    const fourthRange = findNthTextRange(editor, line, 3);
    editor.commands.setTextSelection(fourthRange.from);

    applyListToolbar(editor, false, firstRange);

    const html = editor.getHTML();
    expect(html).toMatch(new RegExp(`^<ul><li><p>${escapeRegExp(line)}</p></li></ul>`));
    expect(html).toContain(`<h2>${line}</h2>`);
  });
});

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function findNthTextRange(
  editor: Editor,
  text: string,
  occurrence: number,
): { from: number; to: number } {
  let matchIndex = -1;
  let from = -1;
  let to = -1;
  editor.state.doc.descendants((node, pos) => {
    if (from >= 0) return false;
    if (node.isText && node.text?.includes(text)) {
      matchIndex += 1;
      if (matchIndex === occurrence) {
        const idx = node.text.indexOf(text);
        from = pos + idx;
        to = from + text.length;
        return false;
      }
    }
  });
  if (from < 0) throw new Error(`Text occurrence ${occurrence} not found: ${text}`);
  return { from, to };
}