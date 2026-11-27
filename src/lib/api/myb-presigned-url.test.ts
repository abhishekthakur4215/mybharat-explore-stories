import {
  buildMybPresignRequestBody,
  parseMybPresignResponse,
  requestMybPresignedUrl,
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

  it('builds the request body like the API expects', () => {
    expect(buildMybPresignRequestBody('Blog 14.WEBP', 'blogs/blog_images')).toEqual({
      file_name: 'Blog14',
      folder_name: 'blogs/blog_images',
      file_extension: '.webp',
    });
    // No extension in the name: use the MIME type.
    expect(buildMybPresignRequestBody('clip', 'reels/reel_videos', 'video/mp4')).toEqual({
      file_name: 'clip',
      folder_name: 'reels/reel_videos',
      file_extension: '.mp4',
    });
  });

  it('reads the upload URL and keeps the file name exactly as stored', () => {
    expect(
      parseMybPresignResponse({
        data: {
          s3_presigned_put_url:
            'https://bucket.s3.test/reels/reel_images/blog16_1795681747png?sig=1',
          s3_file_name: 'blog16_1795681747png',
        },
      }),
    ).toEqual({
      presigned_url:
        'https://bucket.s3.test/reels/reel_images/blog16_1795681747png?sig=1',
      s3_file_name: 'blog16_1795681747png',
    });
  });

  it('throws a fixed message for an invalid response', () => {
    expect(() =>
      parseMybPresignResponse({ data: {} }),
    ).toThrow(/^Invalid presigned URL response$/);
    expect(() => parseMybPresignResponse(null)).toThrow(
      /^Invalid presigned URL response$/,
    );
  });

  it('POSTs JSON with the bearer token to the Voices endpoint', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        data: {
          s3_presigned_put_url: 'https://bucket.s3.test/reels/reel_videos/clip_9.mp4?sig=1',
          s3_file_name: 'clip_9.mp4',
        },
      }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const result = await requestMybPresignedUrl({
      fileName: 'clip.mp4',
      mimeType: 'video/mp4',
      folderName: 'reels/reel_videos',
      authorization: 'Bearer jwt',
    });

    expect(result.s3_file_name).toBe('clip_9.mp4');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.test/api/voices/v1/get-myb-presigned-url');
    expect(init.headers).toMatchObject({
      Authorization: 'Bearer jwt',
      'Content-Type': 'application/json',
    });
    expect(JSON.parse(init.body)).toEqual({
      file_name: 'clip',
      folder_name: 'reels/reel_videos',
      file_extension: '.mp4',
    });
  });

  it('fails with the HTTP status only', async () => {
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
    ).rejects.toThrow(/^Failed to get upload URL \(401\)$/);
  });

  it('fails when the API base URL is not configured', async () => {
    process.env.NEXT_PUBLIC_STORIES_API_BASE_URL = '';
    await expect(
      requestMybPresignedUrl({
        fileName: 'a.png',
        folderName: 'articles',
        authorization: 'Bearer x',
      }),
    ).rejects.toThrow('NEXT_PUBLIC_STORIES_API_BASE_URL is not configured');
  });
});
