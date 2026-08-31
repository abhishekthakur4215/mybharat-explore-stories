/** @jest-environment jsdom */

import type { Editor } from '@tiptap/core';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { StoryRichTextEditor } from './StoryRichTextEditor';

const mockRect = {
  top: 0,
  left: 0,
  bottom: 20,
  right: 100,
  width: 100,
  height: 20,
  x: 0,
  y: 0,
  toJSON: () => ({}),
};

const mockRectList = {
  length: 1,
  item: () => mockRect,
  0: mockRect,
  [Symbol.iterator]: function* rectIterator() {
    yield mockRect;
  },
};

function patchDomRects(proto: object) {
  Object.assign(proto, {
    getClientRects: () => mockRectList,
    getBoundingClientRect: () => mockRect,
  });
}

beforeAll(() => {
  patchDomRects(Element.prototype);
  patchDomRects(Range.prototype);
  patchDomRects(Text.prototype);
});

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

describe('StoryRichTextEditor integration', () => {
  it('shows the character counter for prefilled content without focusing the editor', async () => {
    const prefilledText = 'Prefilled body text for counter.';
    render(
      <StoryRichTextEditor
        value={`<p>${prefilledText}</p>`}
        onChange={() => {}}
        maxLength={500}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText(`${prefilledText.length}/500`)).toBeInTheDocument();
    });
  });

  it('shows truncated prefill instead of a blank editor when value exceeds maxLength', async () => {
    const overLimit = 'A'.repeat(1200);
    let tipTapEditor: Editor | null = null;

    render(
      <StoryRichTextEditor
        value={`<p>${overLimit}<img src="https://cdn.test/x.jpg" /></p>`}
        onChange={() => {}}
        maxLength={1000}
        allowImages={false}
        onEditorCreate={(editor) => {
          tipTapEditor = editor;
        }}
      />,
    );

    await waitFor(() => expect(tipTapEditor).not.toBeNull());
    await waitFor(() => {
      const text = tipTapEditor!.getText();
      expect(text.length).toBeGreaterThan(0);
      expect(text.length).toBeLessThanOrEqual(1000);
      expect(tipTapEditor!.getHTML()).not.toMatch(/<img/i);
      expect(screen.getByText(`${text.length}/1000`)).toBeInTheDocument();
    });
  });

  it('applies bullet list to a saved partial selection after toolbar click', async () => {
    const user = userEvent.setup();
    const onChange = jest.fn();
    let tipTapEditor: Editor | null = null;

    render(
      <StoryRichTextEditor
        value=""
        onChange={onChange}
        showListControls
        onEditorCreate={(editor) => {
          tipTapEditor = editor;
        }}
      />,
    );

    await waitFor(() => expect(tipTapEditor).not.toBeNull());
    tipTapEditor!.commands.setContent('<p>First sentence. Second sentence.</p>');
    const range = findTextRange(tipTapEditor!, 'Second sentence.');
    tipTapEditor!.commands.setTextSelection(range);

    await user.click(screen.getByRole('button', { name: 'Bullet list' }));

    await waitFor(() => {
      const html = tipTapEditor!.getHTML();
      expect(html).toContain('First sentence.');
      expect(html).toContain('<ul>');
      expect(html).toContain('Second sentence.');
    });
  });

  it('applies blockquote to a saved partial selection after toolbar click', async () => {
    const user = userEvent.setup();
    const onChange = jest.fn();
    let tipTapEditor: Editor | null = null;

    render(
      <StoryRichTextEditor
        value=""
        onChange={onChange}
        onEditorCreate={(editor) => {
          tipTapEditor = editor;
        }}
      />,
    );

    await waitFor(() => expect(tipTapEditor).not.toBeNull());
    tipTapEditor!.commands.setContent('<p>First sentence. Second sentence.</p>');
    const range = findTextRange(tipTapEditor!, 'Second sentence.');
    tipTapEditor!.commands.setTextSelection(range);

    await user.click(screen.getByRole('button', { name: 'Quote' }));

    await waitFor(() => {
      const html = tipTapEditor!.getHTML();
      expect(html).toContain('<blockquote>');
      expect(html).toContain('Second sentence.');
      expect(html).toMatch(/<p>First sentence\./);
    });
  });

  it('applies H1 to a saved partial selection from the heading menu', async () => {
    const user = userEvent.setup();
    const onChange = jest.fn();
    let tipTapEditor: Editor | null = null;

    render(
      <StoryRichTextEditor
        value=""
        onChange={onChange}
        onEditorCreate={(editor) => {
          tipTapEditor = editor;
        }}
      />,
    );

    await waitFor(() => expect(tipTapEditor).not.toBeNull());
    tipTapEditor!.commands.setContent('<p>First sentence. Second sentence.</p>');
    const range = findTextRange(tipTapEditor!, 'Second sentence.');
    tipTapEditor!.commands.setTextSelection(range);

    await user.click(
      screen.getByRole('button', { name: 'Text format (Paragraph / Headings)' }),
    );
    await user.click(screen.getByRole('button', { name: 'Heading 1 (H1)' }));

    await waitFor(() => {
      const html = tipTapEditor!.getHTML();
      expect(html).toContain('<h1>Second sentence.</h1>');
      expect(html).toMatch(/<p>First sentence\./);
    });
  });

  it('applies H2 to line 1 even when the cursor previously sat on an H2 line 4', async () => {
    const user = userEvent.setup();
    const onChange = jest.fn();
    let tipTapEditor: Editor | null = null;
    const line = 'Basic information required to create the story.';

    render(
      <StoryRichTextEditor
        value=""
        onChange={onChange}
        onEditorCreate={(editor) => {
          tipTapEditor = editor;
        }}
      />,
    );

    await waitFor(() => expect(tipTapEditor).not.toBeNull());
    tipTapEditor!.commands.setContent(
      `<p>${line}</p><p>${line}</p><p>${line}</p><h2>${line}</h2>`,
    );

    // Select line 1 while focused so lastSelectionRef captures it.
    tipTapEditor!.commands.focus();
    const firstRange = findNthOccurrence(tipTapEditor!, line, 0);
    tipTapEditor!.commands.setTextSelection(firstRange);

    // Blur, then collapse onto line 4 — must not wipe the saved line-1 range.
    tipTapEditor!.commands.blur();
    const fourthRange = findNthOccurrence(tipTapEditor!, line, 3);
    tipTapEditor!.commands.setTextSelection(fourthRange.from);

    await user.click(
      screen.getByRole('button', { name: 'Text format (Paragraph / Headings)' }),
    );
    await user.click(screen.getByRole('button', { name: 'Heading 2 (H2)' }));

    await waitFor(() => {
      const html = tipTapEditor!.getHTML();
      expect(html.startsWith(`<h2>${line}</h2>`)).toBe(true);
      const h2Count = (html.match(/<h2>/g) ?? []).length;
      expect(h2Count).toBeGreaterThanOrEqual(2);
      expect(html).toContain(`<p>${line}</p><p>${line}</p><h2>${line}</h2>`);
    });
  });
});
function findNthOccurrence(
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