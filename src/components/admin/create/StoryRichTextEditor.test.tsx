import { render, screen } from '@testing-library/react';

import { StoryRichTextEditor } from './StoryRichTextEditor';

jest.mock('@tiptap/react', () => ({
  useEditor: () => null,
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
});
