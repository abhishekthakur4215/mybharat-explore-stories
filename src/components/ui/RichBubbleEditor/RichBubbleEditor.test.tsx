import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { RichBubbleEditor } from './RichBubbleEditor';
import type { RichBubbleEditorHandle } from './RichBubbleEditor';

describe('RichBubbleEditor', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('renders editor with placeholder', () => {
    const handleChange = jest.fn();
    render(
      <RichBubbleEditor
        value=""
        onChange={handleChange}
        placeholder="Write short description..."
      />
    );
    expect(screen.getByRole('textbox')).toBeInTheDocument();
  });

  it('sanitizes supplied HTML, exposes validation attributes, and reports blur', async () => {
    const onBlur = jest.fn();
    const { container } = render(
      <RichBubbleEditor
        id="story-description"
        value="<p>Safe copy</p><script>unsafe()</script>"
        onChange={jest.fn()}
        onBlur={onBlur}
        error="Description is required"
        describedBy="description-error"
      />,
    );

    const editor = await screen.findByRole('textbox');
    expect(editor).toHaveAttribute('id', 'story-description');
    expect(editor).toHaveAttribute('aria-describedby', 'description-error');
    expect(container.querySelector('.rich-editor-container-error')).toBeInTheDocument();
    expect(editor).toHaveTextContent('Safe copy');
    expect(editor.querySelector('script')).not.toBeInTheDocument();

    fireEvent.blur(editor);
    expect(onBlur).toHaveBeenCalledTimes(1);
  });

  it('emits edited HTML and enforces the configured character limit', async () => {
    const user = userEvent.setup();
    const onChange = jest.fn();
    render(
      <RichBubbleEditor
        value=""
        onChange={onChange}
        maxLength={3}
        maxImages={2}
      />,
    );

    const editor = await screen.findByRole('textbox');
    await user.type(editor, 'abcd');

    expect(editor).toHaveTextContent('abc');
    expect(onChange).toHaveBeenLastCalledWith('<p>abc</p>');
  });

  it('reflects external value changes without emitting a change callback', async () => {
    const onChange = jest.fn();
    const { rerender } = render(
      <RichBubbleEditor value="<p>First</p>" onChange={onChange} />,
    );
    const editor = await screen.findByRole('textbox');
    expect(editor).toHaveTextContent('First');
    onChange.mockClear();

    rerender(
      <RichBubbleEditor value="<p>Updated</p>" onChange={onChange} />,
    );

    await waitFor(() => expect(editor).toHaveTextContent('Updated'));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('opens the toolbar ref API and applies formatting, list, color, and alignment controls', async () => {
    const user = userEvent.setup();
    const ref = createRef<RichBubbleEditorHandle>();
    const onChange = jest.fn();
    render(
      <RichBubbleEditor
        ref={ref}
        value=""
        onChange={onChange}
        showListControls
      />,
    );
    const editor = await screen.findByRole('textbox');
    await user.type(editor, 'Formatted words');
    await user.keyboard('{Control>}a{/Control}');

    act(() => ref.current?.toggleToolbar());
    const bold = screen.getByTitle('Bold');
    await user.click(bold);
    expect(onChange).toHaveBeenLastCalledWith(
      expect.stringContaining('<strong>Formatted words</strong>'),
    );

    await user.click(screen.getByTitle('Bullet list'));
    expect(editor.querySelector('ul')).toBeInTheDocument();

    await user.click(screen.getByTitle('Highlight'));
    await user.click(screen.getByTitle('Yellow'));
    expect(editor.querySelector('mark')).toBeInTheDocument();

    await user.click(screen.getByTitle('Text color'));
    await user.click(screen.getByTitle('Blue'));
    expect(editor.querySelector('[data-text-color="#2563EB"]')).toBeInTheDocument();

    await user.click(screen.getByTitle('Align center'));
    expect(editor.querySelector('p')).toHaveStyle({ textAlign: 'center' });
  });

  it('accepts only allowed links and removes a link when the prompt is blank', async () => {
    const user = userEvent.setup();
    const ref = createRef<RichBubbleEditorHandle>();
    render(<RichBubbleEditor ref={ref} value="" onChange={jest.fn()} />);
    const editor = await screen.findByRole('textbox');
    await user.type(editor, 'linked words');
    await user.keyboard('{Control>}a{/Control}');
    act(() => ref.current?.toggleToolbar());
    const prompt = jest.spyOn(window, 'prompt');

    prompt.mockReturnValueOnce('javascript:alert(1)');
    await user.click(screen.getByTitle('Link'));
    expect(screen.getByRole('status')).toHaveTextContent(
      'Only http(s) and mailto links are allowed.',
    );
    expect(editor.querySelector('a')).not.toBeInTheDocument();

    prompt.mockReturnValueOnce('https://example.test');
    await user.click(screen.getByTitle('Link'));
    expect(editor.querySelector('a')).toHaveAttribute(
      'href',
      'https://example.test',
    );

    prompt.mockReturnValueOnce('');
    await user.click(screen.getByTitle('Link'));
    expect(editor.querySelector('a')).not.toBeInTheDocument();
  });

  it('validates image selections and inserts a successfully uploaded image', async () => {
    const uploadImage = jest.fn().mockResolvedValue('/uploads/photo.png');
    const { container } = render(
      <RichBubbleEditor
        value=""
        onChange={jest.fn()}
        uploadImage={uploadImage}
      />,
    );
    await screen.findByRole('textbox');
    const fileInput = container.querySelector('input[type="file"]');
    expect(fileInput).not.toBeNull();

    fireEvent.change(fileInput!, {
      target: { files: [new File(['text'], 'notes.txt', { type: 'text/plain' })] },
    });
    expect(screen.getByRole('status')).toHaveTextContent(
      'Please choose an image file.',
    );
    expect(uploadImage).not.toHaveBeenCalled();

    const imageFile = new File(['image'], 'photo.png', { type: 'image/png' });
    fireEvent.change(fileInput!, { target: { files: [imageFile] } });
    await waitFor(() => expect(uploadImage).toHaveBeenCalledWith(imageFile));
    expect(await screen.findByRole('img', { name: 'photo.png' })).toBeInTheDocument();
  });

  it('reports an image-upload error and respects the image limit', async () => {
    const uploadImage = jest.fn().mockRejectedValue(new Error('Upload unavailable'));
    const { container, rerender } = render(
      <RichBubbleEditor
        value=""
        onChange={jest.fn()}
        uploadImage={uploadImage}
        maxImages={1}
      />,
    );
    await screen.findByRole('textbox');
    const fileInput = container.querySelector('input[type="file"]')!;
    const imageFile = new File(['image'], 'photo.png', { type: 'image/png' });
    fireEvent.change(fileInput, { target: { files: [imageFile] } });

    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Upload unavailable'),
    );
    expect(uploadImage).toHaveBeenCalledTimes(1);

    rerender(
      <RichBubbleEditor
        value="<p><img src=&quot;https://cdn.test/existing.png&quot; alt=&quot;existing&quot; /></p>"
        onChange={jest.fn()}
        uploadImage={uploadImage}
        maxImages={1}
      />,
    );
    await screen.findByRole('img', { name: 'existing' });
    const cappedInput = container.querySelector('input[type="file"]')!;
    fireEvent.change(cappedInput, { target: { files: [imageFile] } });
    expect(screen.getByRole('status')).toHaveTextContent(
      'You can add at most 1 images.',
    );
    expect(uploadImage).toHaveBeenCalledTimes(1);
  });

  it('closes the floating toolbar on outside interaction and hides list controls when disabled', async () => {
    const ref = createRef<RichBubbleEditorHandle>();
    render(
      <RichBubbleEditor
        ref={ref}
        value=""
        onChange={jest.fn()}
        allowImages={false}
        showListControls={false}
      />,
    );
    await screen.findByRole('textbox');
    act(() => ref.current?.toggleToolbar());

    expect(screen.queryByTitle('Bullet list')).not.toBeInTheDocument();
    expect(screen.queryByTitle('Insert image')).not.toBeInTheDocument();
    expect(screen.getByTitle('Bold')).toBeInTheDocument();

    fireEvent.mouseDown(document.body);
    expect(screen.queryByTitle('Bold')).not.toBeInTheDocument();
  });
});
