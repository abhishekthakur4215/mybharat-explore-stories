import { compressImageForUpload } from './compressImageForUpload';

type FakeBitmap = Pick<ImageBitmap, 'width' | 'height' | 'close'>;

const originalGetContext = Object.getOwnPropertyDescriptor(
  HTMLCanvasElement.prototype,
  'getContext',
);
const originalToBlob = Object.getOwnPropertyDescriptor(
  HTMLCanvasElement.prototype,
  'toBlob',
);
const originalCreateImageBitmap = Object.getOwnPropertyDescriptor(
  globalThis,
  'createImageBitmap',
);

function file(name = 'photo.png', size = 100): File {
  return new File([new Uint8Array(size)], name, { type: 'image/png' });
}

function bitmap(width = 4000, height = 2000): FakeBitmap {
  return { width, height, close: jest.fn() };
}

function setupCanvas(
  blobs: Record<string, Blob | null>,
  context: unknown = { drawImage: jest.fn() },
) {
  let canvas: HTMLCanvasElement | null = null;
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    configurable: true,
    value: function getContext() {
      canvas = this as HTMLCanvasElement;
      return context;
    },
  });
  Object.defineProperty(HTMLCanvasElement.prototype, 'toBlob', {
    configurable: true,
    value(callback: BlobCallback, type?: string) {
      callback(blobs[type ?? ''] ?? null);
    },
  });
  return () => canvas;
}

function setBitmap(result: FakeBitmap | Error) {
  const create = result instanceof Error
    ? jest.fn().mockRejectedValue(result)
    : jest.fn().mockResolvedValue(result);
  Object.defineProperty(globalThis, 'createImageBitmap', {
    configurable: true,
    value: create,
  });
  return create;
}

function blob(size: number): Blob {
  return new Blob([new Uint8Array(size)]);
}

describe('compressImageForUpload', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-01T00:00:00.000Z'));
  });

  afterEach(() => {
    jest.useRealTimers();
    if (originalGetContext) {
      Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', originalGetContext);
    } else {
      delete (HTMLCanvasElement.prototype as { getContext?: unknown }).getContext;
    }
    if (originalToBlob) {
      Object.defineProperty(HTMLCanvasElement.prototype, 'toBlob', originalToBlob);
    } else {
      delete (HTMLCanvasElement.prototype as { toBlob?: unknown }).toBlob;
    }
    if (originalCreateImageBitmap) {
      Object.defineProperty(globalThis, 'createImageBitmap', originalCreateImageBitmap);
    } else {
      delete (globalThis as { createImageBitmap?: unknown }).createImageBitmap;
    }
  });

  it('returns non-image files unchanged without creating a bitmap', async () => {
    const original = new File(['text'], 'notes.txt', { type: 'text/plain' });
    const create = setBitmap(bitmap());

    await expect(compressImageForUpload(original)).resolves.toBe(original);
    expect(create).not.toHaveBeenCalled();
  });

  it('resizes an oversized image and selects the smallest compressed format', async () => {
    const currentBitmap = bitmap();
    const create = setBitmap(currentBitmap);
    const getCanvas = setupCanvas({
      'image/webp': blob(90),
      'image/jpeg': blob(60),
      'image/png': blob(80),
    });

    const result = await compressImageForUpload(file('my photo.png'));

    expect(result).toMatchObject({
      name: 'my-photo.jpg',
      type: 'image/jpeg',
      size: 60,
      lastModified: Date.parse('2026-12-01T00:00:00.000Z'),
    });
    expect(getCanvas()?.width).toBe(1920);
    expect(getCanvas()?.height).toBe(960);
    expect(currentBitmap.close).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('keeps the original when no canvas context is available', async () => {
    const currentBitmap = bitmap(800, 600);
    setBitmap(currentBitmap);
    setupCanvas({}, null);
    const original = file();

    await expect(compressImageForUpload(original)).resolves.toBe(original);
    expect(currentBitmap.close).toHaveBeenCalledTimes(1);
  });

  it('keeps the original if encoders return no usable blobs', async () => {
    setBitmap(bitmap(800, 600));
    setupCanvas({
      'image/webp': null,
      'image/jpeg': blob(0),
      'image/png': null,
    });
    const original = file();

    await expect(compressImageForUpload(original)).resolves.toBe(original);
  });

  it('keeps the smallest candidate when none beats the 1% threshold', async () => {
    setBitmap(bitmap(800, 600));
    setupCanvas({
      'image/webp': blob(100),
      'image/jpeg': blob(99),
      'image/png': blob(110),
    });
    const original = file('small.png', 100);

    await expect(compressImageForUpload(original)).resolves.toMatchObject({
      name: 'small.jpg',
      type: 'image/jpeg',
      size: 99,
    });
  });

  it('returns the original when the smallest encoded result is not smaller', async () => {
    setBitmap(bitmap(800, 600));
    setupCanvas({
      'image/webp': blob(110),
      'image/jpeg': blob(120),
      'image/png': blob(130),
    });
    const original = file();

    await expect(compressImageForUpload(original)).resolves.toBe(original);
  });

  it('returns the original if bitmap creation fails', async () => {
    const original = file();
    setBitmap(new Error('unsupported image'));

    await expect(compressImageForUpload(original)).resolves.toBe(original);
  });
});
