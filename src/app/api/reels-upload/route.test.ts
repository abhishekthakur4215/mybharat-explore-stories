import { requestMybPresignedUrl } from '@/lib/api/myb-presigned-url';

import { POST } from './route';

jest.mock('@/lib/api/myb-presigned-url', () => ({
  requestMybPresignedUrl: jest.fn(),
}));

const requestPresigned = requestMybPresignedUrl as jest.MockedFunction<
  typeof requestMybPresignedUrl
>;
const originalProcessEnv = process.env;

function setNodeEnv(value: string | undefined) {
  Object.defineProperty(process, 'env', {
    configurable: true,
    writable: true,
    value: { ...process.env, NODE_ENV: value },
  });
}

describe('reel upload route', () => {
  afterEach(() => {
    Object.defineProperty(process, 'env', {
      configurable: true,
      writable: true,
      value: originalProcessEnv,
    });
    jest.restoreAllMocks();
    requestPresigned.mockReset();
  });

  function uploadRequest(options?: {
    authorization?: string;
    fileSize?: number;
    folder?: string;
    file?: File | null;
  }): Request {
    const file =
      options?.file === null
        ? null
        : options?.file ??
          new File([new Uint8Array(1)], 'clip.png', { type: 'image/png' });
    if (file && options?.fileSize !== undefined) {
      Object.defineProperty(file, 'size', { configurable: true, value: options.fileSize });
    }
    if (file && !('arrayBuffer' in file)) {
      Object.defineProperty(file, 'arrayBuffer', {
        configurable: true,
        value: async () => new Uint8Array(1).buffer,
      });
    }
    const form = {
      get(name: string) {
        if (name === 'file') return file;
        if (name === 'folder') return options?.folder ?? null;
        return null;
      },
    } as FormData;
    return {
      headers: new Headers({
        authorization: options?.authorization ?? 'Bearer upload-token',
      }),
      formData: async () => form,
    } as unknown as Request;
  }

  beforeEach(() => {
    setNodeEnv('development');
    process.env.NEXT_PUBLIC_CDN_BASE_URL = 'https://cdn.test';
    requestPresigned.mockResolvedValue({
      presigned_url: 'https://storage.test/upload',
      s3_file_name: 'stored.png',
    });
  });

  it('hides the development upload route outside development mode', async () => {
    setNodeEnv('production');

    const response = await POST(uploadRequest());

    expect(response.status).toBe(404);
    expect(requestPresigned).not.toHaveBeenCalled();
  });

  it('requires a bearer token before validating the upload', async () => {
    const response = await POST(uploadRequest({ authorization: 'token-without-scheme' }));

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ message: 'Token is missing' });
    expect(requestPresigned).not.toHaveBeenCalled();
  });

  it('reports a missing CDN setting', async () => {
    process.env.NEXT_PUBLIC_CDN_BASE_URL = '';

    const response = await POST(uploadRequest());

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      message: 'NEXT_PUBLIC_CDN_BASE_URL is not configured',
    });
  });

  it('rejects missing, empty, oversized, and disallowed uploads', async () => {
    const noFile = await POST(uploadRequest({ file: null }));
    expect(noFile.status).toBe(400);

    const emptyFile = await POST(
      uploadRequest({ file: new File([], 'empty.png', { type: 'image/png' }) }),
    );
    expect(emptyFile.status).toBe(400);

    const tooLarge = await POST(
      uploadRequest({ fileSize: 200 * 1024 * 1024 + 1 }),
    );
    expect(tooLarge.status).toBe(413);

    const invalidFolder = await POST(uploadRequest({ folder: 'unexpected' }));
    expect(invalidFolder.status).toBe(400);
    expect(requestPresigned).not.toHaveBeenCalled();
  });

  it('returns a gateway error when requesting a presigned URL fails', async () => {
    requestPresigned.mockRejectedValueOnce(new Error('presign unavailable'));

    const response = await POST(
      uploadRequest({ folder: 'reels/reel_images' }),
    );

    expect(response.status).toBe(502);
    await expect(response.json()).resolves.toEqual({
      message: 'presign unavailable',
    });
  });

  it('rejects a presigned URL that is not HTTPS', async () => {
    requestPresigned.mockResolvedValueOnce({
      presigned_url: 'http://storage.test/upload',
      s3_file_name: 'stored.png',
    });

    const response = await POST(
      uploadRequest({ folder: 'reels/reel_images' }),
    );

    expect(response.status).toBe(502);
    await expect(response.json()).resolves.toEqual({
      message: 'Unexpected upload URL',
    });
  });

  it('uploads to storage and returns the CDN URL', async () => {
    const fetch = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(null, { status: 200 }),
    );

    const response = await POST(
      uploadRequest({ folder: 'reels/reel_videos' }),
    );

    expect(requestPresigned).toHaveBeenCalledWith(
      expect.objectContaining({
        fileName: 'clip.png',
        mimeType: 'image/png',
        folderName: 'reels/reel_videos',
        authorization: 'Bearer upload-token',
      }),
    );
    expect(fetch).toHaveBeenCalledWith(
      'https://storage.test/upload',
      expect.objectContaining({
        method: 'PUT',
        headers: { 'Content-Type': 'image/png' },
      }),
    );
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      url: 'https://cdn.test/reels/reel_videos/stored.png',
    });
  });

  it('reports storage upload failures', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(null, { status: 503 }),
    );

    const response = await POST(
      uploadRequest({ folder: 'reels/reel_images' }),
    );

    expect(response.status).toBe(502);
    await expect(response.json()).resolves.toEqual({
      message: 'S3 upload failed (503)',
    });
  });
});
