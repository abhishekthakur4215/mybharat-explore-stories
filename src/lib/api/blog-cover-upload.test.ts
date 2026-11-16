/**
 * @jest-environment jsdom
 */

import {
  uploadArticleImageToS3,
  uploadBlogImageToS3,
} from '@/lib/api/blogs';

const PRESIGNED_URL_ENDPOINT =
  'https://usergen-beta.mybharats.in/api/get_file_presigned_url';

function presignedApiJson(
  s3_file_name: string,
  presigned_url = 'https://s3.test/presigned',
) {
  return {
    status_code: 200,
    message: 'success',
    data: {
      s3_presigned_put_url: presigned_url,
      path: s3_file_name.includes('/')
        ? s3_file_name
        : `articles/${s3_file_name}`,
      s3_file_name,
    },
  };
}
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
        json: async () => presignedApiJson('cover-123.png'),
      })
      .mockResolvedValueOnce({ ok: true });
    global.fetch = fetchMock as unknown as typeof fetch;

    const result = await uploadBlogImageToS3(makeFile());

    expect(mockedCompress).toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledWith(
      PRESIGNED_URL_ENDPOINT,
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer test-token',
        }),
      }),
    );
    expect(result).toBe('/blogs/blog_images/cover-123.png');
  });

  it('uploads article cover via presigned URL to /articles path', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => presignedApiJson('cover-456.png'),
      })
      .mockResolvedValueOnce({ ok: true });
    global.fetch = fetchMock as unknown as typeof fetch;

    const result = await uploadArticleImageToS3(makeFile());

    expect(fetchMock).toHaveBeenCalledWith(
      PRESIGNED_URL_ENDPOINT,
      expect.objectContaining({
        method: 'POST',
        body: expect.any(URLSearchParams),
        headers: expect.objectContaining({
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        }),
      }),
    );
    const body = fetchMock.mock.calls[0]?.[1]?.body as URLSearchParams;
    expect(body.get('folder_name')).toBe('articles');
    expect(result).toBe('/articles/cover-456.png');
  });

  it('retries the PUT once on failure then succeeds', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => presignedApiJson('cover-123.png'),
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
        json: async () => presignedApiJson('cover-123.png'),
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
