import {
  checkPodcastModuleAuth,
  createPodcast,
  getPodcastImagePresignedUrl,
  publishPodcastFromForm,
} from '@/lib/api/podcast-write';

describe('podcast-write API', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('checks module auth', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true }),
    });

    await expect(checkPodcastModuleAuth('test-token')).resolves.toBeUndefined();
  });

  it('creates a podcast', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, data: { slug: 'new-ep' } }),
    });

    const result = await createPodcast(
      { title: 'New Episode', video_type: 'link', video_link: 'https://youtu.be/x' },
      'test-token',
    );
    expect(result).toMatchObject({ success: true });
  });

  it('requests image presigned URL', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        upload_url: 'https://upload.test/put',
        file_url: 'https://cdn.test/file.jpg',
      }),
    });

    const file = new File(['abc'], 'thumb.jpg', { type: 'image/jpeg' });
    const result = await getPodcastImagePresignedUrl(file, 'test-token');
    expect(result.uploadUrl).toContain('upload.test');
    expect(result.fileUrl).toContain('cdn.test');
  });

  it('publishes from form input', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          upload_url: 'https://upload.test/put',
          file_url: 'https://cdn.test/file.jpg',
        }),
      })
      .mockResolvedValueOnce({ ok: true })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, data: { slug: 'new-ep' } }),
      });

    const file = new File(['abc'], 'thumb.jpg', { type: 'image/jpeg' });
    const result = await publishPodcastFromForm(
      {
        title: 'Episode',
        shortDescription: 'Short',
        aboutHtml: '<p>About</p>',
        podcastLink: 'https://youtu.be/abc',
        publishDate: '2026-07-13',
        thumbnailFile: file,
        guests: [],
      },
      'test-token',
    );

    expect(result).toMatchObject({ success: true });
  });
});
