/**
 * @jest-environment jsdom
 */

import { appBasePath } from '@/constants/constants';
import { uploadBlogImageToS3 } from '@/lib/api/blog-cover-upload';
import { compressImageForUpload } from '@/utils/compressImageForUpload';
import { readAuthToken } from '@/lib/auth-token';

jest.mock('@/utils/compressImageForUpload', () => ({
  compressImageForUpload: jest.fn(),
}));

jest.mock('@/lib/auth-token', () => ({
  readAuthToken: jest.fn(),
}));

const mockedCompress = compressImageForUpload as jest.MockedFunction<
  typeof compressImageForUpload
>;
const mockedReadAuthToken = readAuthToken as jest.MockedFunction<
  typeof readAuthToken
>;

function makeFile(name = 'cover.png'): File {
  return new File(['fake-image-bytes'], name, { type: 'image/png' });
}

describe('uploadBlogImageToS3', () => {
  const originalYuva = process.env.NEXT_PUBLIC_YUVA_BASE_URL;

  beforeEach(() => {
    jest.useFakeTimers();
    process.env.NEXT_PUBLIC_YUVA_BASE_URL = 'https://yuva.test';
    mockedCompress.mockResolvedValue(makeFile());
    mockedReadAuthToken.mockReturnValue('test-token');
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
    process.env.NEXT_PUBLIC_YUVA_BASE_URL = originalYuva;
  });

  it('uploads and returns the CDN-relative object path on success', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          presigned_url: 'https://s3.test/presigned',
          s3_file_name: 'cover-123.png',
        }),
      })
      .mockResolvedValueOnce({ ok: true });
    global.fetch = fetchMock as unknown as typeof fetch;

    const result = await uploadBlogImageToS3(makeFile());

    expect(mockedCompress).toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledWith(
      `${appBasePath}/api/yuva-proxy/tasks/get_file_presigned_url`,
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer test-token',
        }),
      }),
    );
    expect(result).toBe('/blogs/blog_images/cover-123.png');
  });

  it('retries the PUT once on failure then succeeds', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          presigned_url: 'https://s3.test/presigned',
          s3_file_name: 'cover-123.png',
        }),
      })
      .mockResolvedValueOnce({ ok: false, status: 500 })
      .mockResolvedValueOnce({ ok: true });
    global.fetch = fetchMock as unknown as typeof fetch;

    const promise = uploadBlogImageToS3(makeFile());
    await jest.advanceTimersByTimeAsync(500);
    const result = await promise;

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(result).toBe('/blogs/blog_images/cover-123.png');
  });

  it('throws after two failed PUT attempts', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          presigned_url: 'https://s3.test/presigned',
          s3_file_name: 'cover-123.png',
        }),
      })
      .mockResolvedValueOnce({ ok: false, status: 500 })
      .mockResolvedValueOnce({ ok: false, status: 500 });
    global.fetch = fetchMock as unknown as typeof fetch;

    const promise = uploadBlogImageToS3(makeFile());
    const expectation = expect(promise).rejects.toThrow('S3 upload failed: 500');
    await jest.advanceTimersByTimeAsync(500);
    await expectation;

    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
