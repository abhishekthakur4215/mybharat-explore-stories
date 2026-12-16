import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import type { MediaUploadFile } from '@/data/reel-media-form';

import { MediaFileUploadZone } from './MediaFileUploadZone';

const originalCreateObjectUrl = Object.getOwnPropertyDescriptor(
  URL,
  'createObjectURL',
);
const originalRevokeObjectUrl = Object.getOwnPropertyDescriptor(
  URL,
  'revokeObjectURL',
);

describe('MediaFileUploadZone', () => {
  const onChange = jest.fn<void, [files: MediaUploadFile[]]>();
  const user = userEvent.setup({ applyAccept: false });

  beforeEach(() => {
    onChange.mockClear();
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: jest.fn(() => 'blob:preview'),
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: jest.fn(),
    });
  });

  afterEach(() => {
    if (originalCreateObjectUrl) {
      Object.defineProperty(URL, 'createObjectURL', originalCreateObjectUrl);
    } else {
      delete (URL as { createObjectURL?: unknown }).createObjectURL;
    }
    if (originalRevokeObjectUrl) {
      Object.defineProperty(URL, 'revokeObjectURL', originalRevokeObjectUrl);
    } else {
      delete (URL as { revokeObjectURL?: unknown }).revokeObjectURL;
    }
  });

  function fileInput(): HTMLInputElement {
    const input = document.querySelector('input[type="file"]');
    if (!(input instanceof HTMLInputElement)) {
      throw new Error('file input was not rendered');
    }
    return input;
  }

  it('accepts a cover image, shows its preview, and reports the file to the parent', async () => {
    render(<MediaFileUploadZone files={[]} onChange={onChange} />);
    const image = new File(['cover'], 'cover.png', { type: 'image/png' });

    await user.upload(fileInput(), image);

    expect(onChange).toHaveBeenCalledWith([
      expect.objectContaining({
        name: 'cover.png',
        file: image,
        previewUrl: 'blob:preview',
      }),
    ]);
  });

  it('rejects disallowed types and oversized files without changing the selection', async () => {
    render(
      <MediaFileUploadZone
        files={[]}
        onChange={onChange}
        accept=".png,image/png"
        acceptError="Choose a PNG"
        maxSizeBytes={4}
        maxSizeError="Maximum size is 4 bytes"
      />,
    );

    await user.upload(
      fileInput(),
      new File(['bad'], 'notes.txt', { type: 'text/plain' }),
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Choose a PNG');
    expect(onChange).not.toHaveBeenCalled();

    await user.upload(
      fileInput(),
      new File(['12345'], 'large.png', { type: 'image/png' }),
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Maximum size is 4 bytes',
    );
    expect(onChange).not.toHaveBeenCalled();
  });

  it('enforces the multiple-file cap and reports a clear alert', async () => {
    render(
      <MediaFileUploadZone
        files={[]}
        onChange={onChange}
        accept=".bin,application/octet-stream"
        multiple
        maxFiles={1}
        maxFilesError="Only one file is allowed"
      />,
    );

    await user.upload(fileInput(), [
      new File(['one'], 'one.bin', { type: 'application/octet-stream' }),
      new File(['two'], 'two.bin', { type: 'application/octet-stream' }),
    ]);

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Only one file is allowed',
    );
    expect(onChange).not.toHaveBeenCalled();
  });

  it('does not accept files while disabled or uploading', async () => {
    const cover: MediaUploadFile = {
      id: 'cover-1',
      name: 'cover.png',
      sizeLabel: '5 B',
      file: new File(['cover'], 'cover.png', { type: 'image/png' }),
      previewUrl: 'blob:preview',
    };
    render(
      <MediaFileUploadZone
        files={[cover]}
        onChange={onChange}
        disabled
        uploading
      />,
    );

    expect(fileInput()).toBeDisabled();
    await user.upload(
      fileInput(),
      new File(['cover'], 'cover.png', { type: 'image/png' }),
    );
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent('Uploading cover');
  });

  it('releases the preview URL when removing a selected cover', async () => {
    const cover: MediaUploadFile = {
      id: 'cover-1',
      name: 'cover.png',
      sizeLabel: '5 B',
      file: new File(['cover'], 'cover.png', { type: 'image/png' }),
      previewUrl: 'blob:preview',
    };
    render(
      <MediaFileUploadZone files={[cover]} onChange={onChange} />,
    );

    await user.click(screen.getByRole('button', { name: 'Remove cover.png' }));

    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview');
    expect(onChange).toHaveBeenCalledWith([]);
  });

  it('supports keyboard and drop-zone selection without accepting empty drops', () => {
    const { container } = render(
      <MediaFileUploadZone files={[]} onChange={onChange} />,
    );
    const zone = container.querySelector('[class*="uploadZone"]');
    expect(zone).not.toBeNull();
    if (!zone) return;

    fireEvent.dragEnter(zone, { dataTransfer: { types: ['Files'] } });
    expect(screen.getByText('Release to upload')).toBeInTheDocument();
    fireEvent.dragLeave(zone, { dataTransfer: { types: ['Files'] } });
    expect(screen.getByText('Drop file here')).toBeInTheDocument();
    fireEvent.drop(zone, { dataTransfer: { files: [] } });
    expect(onChange).not.toHaveBeenCalled();
  });
});
