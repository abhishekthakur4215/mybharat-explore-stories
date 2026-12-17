import { compressReelImage } from './compressReelImage';

const originalImageSource = Object.getOwnPropertyDescriptor(
  HTMLImageElement.prototype,
  'src',
);
const originalGetContext = Object.getOwnPropertyDescriptor(
  HTMLCanvasElement.prototype,
  'getContext',
);
const originalToBlob = Object.getOwnPropertyDescriptor(
  HTMLCanvasElement.prototype,
  'toBlob',
);

function imageFile(name = 'thumbnail.PNG'): File {
  return new File(['image'], name, { type: 'image/png' });
}

function configureImageLoad(width: number, height: number) {
  Object.defineProperty(HTMLImageElement.prototype, 'src', {
    configurable: true,
    set(this: HTMLImageElement) {
      Object.defineProperty(this, 'width', { configurable: true, value: width });
      Object.defineProperty(this, 'height', { configurable: true, value: height });
      this.onload?.(new Event('load'));
    },
  });
  jest.spyOn(FileReader.prototype, 'readAsDataURL').mockImplementation(function (
    this: FileReader,
  ) {
    Object.defineProperty(this, 'result', {
      configurable: true,
      value: 'data:image/png;base64,test',
    });
    this.onload?.(new ProgressEvent('load') as ProgressEvent<FileReader>);
  });
}

function configureCanvas(context: unknown, output: Blob | null) {
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    configurable: true,
    value: () => context,
  });
  Object.defineProperty(HTMLCanvasElement.prototype, 'toBlob', {
    configurable: true,
    value(callback: BlobCallback) {
      callback(output);
    },
  });
}

describe('compressReelImage', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    if (originalImageSource) {
      Object.defineProperty(HTMLImageElement.prototype, 'src', originalImageSource);
    } else {
      delete (HTMLImageElement.prototype as { src?: unknown }).src;
    }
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
  });

  it('returns a non-image file without reading or re-encoding it', async () => {
    const original = new File(['text'], 'notes.txt', { type: 'text/plain' });
    const read = jest.spyOn(FileReader.prototype, 'readAsDataURL');

    await expect(compressReelImage(original)).resolves.toBe(original);
    expect(read).not.toHaveBeenCalled();
  });

  it('fits a wide image within 1920px and creates a JPEG with a normalized extension', async () => {
    configureImageLoad(4000, 1000);
    const drawImage = jest.fn();
    configureCanvas({ drawImage }, new Blob([new Uint8Array(20)]));

    const result = await compressReelImage(imageFile());

    expect(drawImage).toHaveBeenCalledWith(
      expect.any(HTMLImageElement),
      0,
      0,
      1920,
      480,
    );
    expect(result).toMatchObject({
      name: 'thumbnail.jpg',
      type: 'image/jpeg',
      size: 20,
    });
  });

  it('fits a tall image within 1080px', async () => {
    configureImageLoad(1000, 3000);
    const drawImage = jest.fn();
    configureCanvas({ drawImage }, new Blob([new Uint8Array(20)]));

    await compressReelImage(imageFile('portrait.webp'));

    expect(drawImage).toHaveBeenCalledWith(
      expect.any(HTMLImageElement),
      0,
      0,
      360,
      1080,
    );
  });

  it('returns the original file when there is no canvas context or output blob', async () => {
    configureImageLoad(800, 600);
    configureCanvas(null, null);
    const original = imageFile('small.png');

    await expect(compressReelImage(original)).resolves.toBe(original);
  });

  it('returns the original file when canvas encoding produces an empty blob', async () => {
    configureImageLoad(800, 600);
    configureCanvas({ drawImage: jest.fn() }, new Blob([]));
    const original = imageFile('small.png');

    await expect(compressReelImage(original)).resolves.toBe(original);
  });

  it('returns the original file when reading or decoding the image fails', async () => {
    const readFailure = jest
      .spyOn(FileReader.prototype, 'readAsDataURL')
      .mockImplementation(function (this: FileReader) {
        this.onerror?.(new ProgressEvent('error') as ProgressEvent<FileReader>);
      });
    const original = imageFile();

    await expect(compressReelImage(original)).resolves.toBe(original);
    expect(readFailure).toHaveBeenCalledTimes(1);

    readFailure.mockRestore();
    configureImageLoad(800, 600);
    Object.defineProperty(HTMLImageElement.prototype, 'src', {
      configurable: true,
      set() {
        this.onerror?.(new Event('error'));
      },
    });
    await expect(compressReelImage(original)).resolves.toBe(original);
  });
});
