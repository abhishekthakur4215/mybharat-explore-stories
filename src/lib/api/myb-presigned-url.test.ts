import {
  buildMybPresignRequestBody,
  parseMybPresignResponse,
  requestMybPresignedUrl,
  resolveMybPresignedUrlEndpoint,
} from '@/lib/api/myb-presigned-url';

describe('myb-presigned-url', () => {
  const originalBase = process.env.NEXT_PUBLIC_STORIES_API_BASE_URL;
  const originalFetch = global.fetch;

  beforeEach(() => {
    process.env.NEXT_PUBLIC_STORIES_API_BASE_URL = 'https://api.test/api/';
  });

  afterEach(() => {
    process.env.NEXT_PUBLIC_STORIES_API_BASE_URL = originalBase;
    global.fetch = originalFetch;
  });

  it('builds the Voices endpoint from NEXT_PUBLIC_STORIES_API_BASE_URL', () => {
    expect(resolveMybPresignedUrlEndpoint()).toBe(
      'https://api.test/api/voices/v1/get-myb-presigned-url',
    );
    process.env.NEXT_PUBLIC_STORIES_API_BASE_URL = '';
    expect(resolveMybPresignedUrlEndpoint()).toBe('');
  });

  it('builds the body like the curl: base name, folder as given, dotted extension', () => {
    expect(
      buildMybPresignRequestBody({
        fileName: 'Blog 14.WEBP',
        folderName: 'blogs/blog_images',
      }),
    ).toEqual({
      file_name: 'Blog14',
      folder_name: 'blogs/blog_images',
      file_extension: '.webp',
    });
    // No extension in the name: fall back to the MIME type.
    expect(
      buildMybPresignRequestBody({
        fileName: 'clip',
        mimeType: 'video/mp4',
        folderName: 'reels',
      }),
    ).toEqual({ file_name: 'clip', folder_name: 'reels', file_extension: '.mp4' });
  });

  it('parses the data envelope; the object name comes from the presigned URL path', () => {
    const url =
      'https://bucket.s3.test/blogs/blog_images/Blog14_1795674935.webp?X-Amz-Signature=1';
    expect(
      parseMybPresignResponse(
        {
          status_code: 200,
          data: { s3_presigned_put_url: url, s3_file_name: 'Blog14_1795674935.webp' },
        },
      ),
    ).toEqual({ presigned_url: url, s3_file_name: 'Blog14_1795674935.webp' });
  });

  it('keeps a dot-less object name exactly as stored (never adds a dot)', () => {
    expect(
      parseMybPresignResponse({
        data: {
          s3_presigned_put_url: 'https://bucket.s3.test/reels/blog16_1795681747png?sig=1',
          s3_file_name: 'blog16_1795681747png',
        },
      }).s3_file_name,
    ).toBe('blog16_1795681747png');
  });

  it('accepts flat responses and prefers `path` for the name', () => {
    expect(
      parseMybPresignResponse({
        presigned_url: 'https://bucket.s3.test/reels/clip_1.mp4?sig=1',
        path: 'reels/clip_1.mp4',
      }),
    ).toEqual({
      presigned_url: 'https://bucket.s3.test/reels/clip_1.mp4?sig=1',
      s3_file_name: 'clip_1.mp4',
    });
  });

  it('throws with the backend message when the response has no URL', () => {
    expect(() =>
      parseMybPresignResponse({ status_code: 400, message: 'folder not allowed' }),
    ).toThrow('Invalid presigned URL response: folder not allowed');
  });

  it('POSTs JSON with the bearer token and returns the parsed upload target', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        data: {
          s3_presigned_put_url: 'https://bucket.s3.test/reels/clip_9.mp4?sig=1',
          s3_file_name: 'clip_9.mp4',
        },
      }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const result = await requestMybPresignedUrl({
      fileName: 'clip.mp4',
      mimeType: 'video/mp4',
      folderName: 'reels',
      authorization: 'Bearer jwt',
    });

    expect(result).toEqual({
      presigned_url: 'https://bucket.s3.test/reels/clip_9.mp4?sig=1',
      s3_file_name: 'clip_9.mp4',
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.test/api/voices/v1/get-myb-presigned-url');
    expect(init.method).toBe('POST');
    expect(init.headers).toMatchObject({
      Authorization: 'Bearer jwt',
      'Content-Type': 'application/json',
    });
    expect(JSON.parse(init.body)).toEqual({
      file_name: 'clip',
      folder_name: 'reels',
      file_extension: '.mp4',
    });
  });

  it('includes the backend message when the request fails', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ message: 'Unauthorized' }),
    }) as unknown as typeof fetch;

    await expect(
      requestMybPresignedUrl({
        fileName: 'a.png',
        folderName: 'articles',
        authorization: 'Bearer x',
      }),
    ).rejects.toThrow('Failed to get upload URL (401): Unauthorized');
  });
});
