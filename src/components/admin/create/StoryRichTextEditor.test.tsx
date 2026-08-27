import { render, screen } from '@testing-library/react';

import { StoryRichTextEditor } from './StoryRichTextEditor';

jest.mock('@tiptap/react', () => ({
  useEditor: () => null,
  useEditorState: ({ selector }: { selector: (ctx: { editor: null }) => unknown }) =>
    selector({ editor: null }),
  EditorContent: () => <div data-testid="editor-content" />,
}));

describe('StoryRichTextEditor', () => {
  it('renders fixed toolbar without blog bubble chrome', () => {
    const { container } = render(
      <StoryRichTextEditor value="" onChange={() => {}} />,
    );

    expect(screen.getByRole('toolbar', { name: 'Text formatting' })).toBeInTheDocument();
    expect(container.querySelector('.rich-editor-toolbar-pill')).toBeNull();
    expect(screen.queryByLabelText('Toggle formatting toolbar')).not.toBeInTheDocument();
  });

  it('renders native text color input like blogs', () => {
    render(<StoryRichTextEditor value="" onChange={() => {}} />);

    const colorInput = screen.getByLabelText('Text color');
    expect(colorInput).toBeInTheDocument();
    expect(colorInput).toHaveAttribute('type', 'color');
    expect(colorInput).toHaveValue('#212121');
  });

  it('shows bold, italic, color, highlight, and link in minimal toolbar mode', () => {
    render(
      <StoryRichTextEditor
        value=""
        onChange={() => {}}
        toolbarMode="minimal"
        allowImages={false}
        showListControls={false}
      />,
    );

    expect(screen.getByRole('button', { name: 'Bold' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Italic' })).toBeInTheDocument();
    expect(screen.getByLabelText('Text color')).toBeInTheDocument();
    expect(
      screen.getByLabelText('Text background highlight'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Insert link')).toBeInTheDocument();
    expect(
      screen.queryByLabelText('Text format (Paragraph / Headings)'),
    ).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Quote')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Insert image')).not.toBeInTheDocument();
  });
});
