import {
  changePodcastWriteStatus,
  createPodcast,
  extractPodcastPostId,
  getPodcastImagePresignedUrl,
  mapPodcastItemToUploadPrefill,
  mapPodcastItemToDuplicateFormInput,
  publishPodcastFromForm,
  savePodcastFromForm,
  updatePodcast,
} from '@/lib/api/podcast-write';

describe('podcast-write API', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('does not call getauth when saving', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: { encoded_id: 'enc-after-auth' },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true }),
      });
    global.fetch = fetchMock;

    await savePodcastFromForm(
      {
        mode: 'submit',
        title: 'Episode',
        shortDescription: 'Short description text here',
        aboutHtml: '<p>About</p>',
        podcastLink: 'https://youtu.be/abc',
        publishDate: '2026-07-13',
        category: 'Volunteering',
        authorName: 'Aishwarya singh',
        thumbnailUrl: 'https://cdn.test/thumb.jpg',
        guests: [],
      },
      'test-token',
    );

    expect(
      fetchMock.mock.calls.some((call) => String(call[0]).includes('getauth')),
    ).toBe(false);
    expect(
      fetchMock.mock.calls.some((call) =>
        String(call[0]).includes('create-podcast'),
      ),
    ).toBe(true);

    const createBody = JSON.parse(
      String(
        fetchMock.mock.calls.find((call) =>
          String(call[0]).includes('create-podcast'),
        )?.[1]?.body ?? '{}',
      ),
    );
    expect(createBody.interviewer_name).toBe('Aishwarya singh');
    expect(createBody.interviewer_designation).toBe('Volunteering');
    expect(createBody.interviewer_toggle).toBe(0);
    expect(createBody.description).toContain('<!--ss-category:Volunteering-->');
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

  it('updates a podcast', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, data: { encoded_id: 'enc-1' } }),
    });

    const result = await updatePodcast(
      {
        post_id: 'enc-1',
        title: 'Updated Episode',
      },
      'test-token',
    );
    expect(result).toMatchObject({ success: true });
  });

  it('extracts podcast post ids from nested payloads', () => {
    expect(
      extractPodcastPostId({
        success: true,
        data: { encoded_id: 'enc-99', title: 'X' },
      }),
    ).toBe('enc-99');
  });

  it('maps admin detail into upload prefill', () => {
    const prefill = mapPodcastItemToUploadPrefill({
      encoded_id: 'enc-1',
      title: 'Episode',
      short_description: 'Short blurb about episode.',
      description: '<!--ss-category:Volunteering-->\n<p>About body</p>',
      video_link: 'https://youtu.be/abc',
      publish_date: '2026-07-13 10:00:00',
      thumbnail: 'https://cdn.test/thumb.jpg',
      status: 'draft',
      guests: [{ name: 'Asha', intro: 'Delhi', designation: 'Host', thumb: 'https://cdn.test/g.jpg' }],
    });
    expect(prefill).toMatchObject({
      postId: 'enc-1',
      title: 'Episode',
      shortDescription: 'Short blurb about episode.',
      aboutHtml: '<p>About body</p>',
      category: 'Volunteering',
      status: 'draft',
    });
  });

  it('splits concatenated short + about out of WP description on edit', () => {
    const prefill = mapPodcastItemToUploadPrefill({
      encoded_id: 'enc-1',
      title: 'Episode',
      short_description: 'Short blurb about episode.',
      description:
        '<!--ss-category:Volunteering-->\nShort blurb about episode.\n\n<p>About body</p>',
      video_link: 'https://youtu.be/abc',
      status: 'draft',
    });
    expect(prefill?.shortDescription).toBe('Short blurb about episode.');
    expect(prefill?.aboutHtml).toBe('<p>About body</p>');
    expect(prefill?.aboutHtml).not.toContain('Short blurb about episode.');
  });

  it('leaves About empty when description is only the short blurb', () => {
    const prefill = mapPodcastItemToUploadPrefill({
      encoded_id: 'enc-1',
      title: 'Episode',
      short_description: 'Short blurb about episode.',
      description: '<!--ss-category:Volunteering-->\nShort blurb about episode.',
    });
    expect(prefill?.shortDescription).toBe('Short blurb about episode.');
    expect(prefill?.aboutHtml).toBe('');
  });

  it('strips images from About HTML on edit prefill', () => {
    const prefill = mapPodcastItemToUploadPrefill({
      encoded_id: 'enc-1',
      title: 'Episode',
      short_description: 'Short blurb about episode.',
      description:
        '<!--ss-category:Volunteering-->\nShort blurb about episode.\n\n<p>About body<img src="https://cdn.test/x.jpg" /></p>',
    });
    expect(prefill?.aboutHtml).toBe('<p>About body</p>');
    expect(prefill?.aboutHtml).not.toMatch(/<img/i);
  });

  it('maps an existing podcast into a duplicate draft form input', () => {
    const input = mapPodcastItemToDuplicateFormInput(
      {
        encoded_id: 'enc-1',
        title: 'Episode',
        short_description: 'Short blurb about episode.',
        description: '<!--ss-category:Volunteering-->\n<p>About body</p>',
        video_link: 'https://youtu.be/abc',
        thumbnail: 'https://cdn.test/thumb.jpg',
        status: 'active',
        guests: [
          {
            name: 'Asha',
            intro: 'Delhi',
            designation: 'Host',
            thumb: 'https://cdn.test/g.jpg',
          },
        ],
      },
      { authorName: 'Test User' },
    );

    expect(input).toMatchObject({
      mode: 'draft',
      title: 'Copy of Episode',
      shortDescription: 'Short blurb about episode.',
      aboutHtml: '<p>About body</p>',
      podcastLink: 'https://youtu.be/abc',
      category: 'Volunteering',
      authorName: 'Test User',
      thumbnailUrl: 'https://cdn.test/thumb.jpg',
    });
    expect(input?.postId).toBeUndefined();
    expect(input?.publishDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(input?.guests).toEqual([
      {
        name: 'Asha',
        location: 'Delhi',
        designation: 'Host',
        thumbUrl: 'https://cdn.test/g.jpg',
      },
    ]);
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

  it('submits from form then sets inactive pending status', async () => {
    const fetchMock = jest
      .fn()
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
        json: async () => ({
          success: true,
          data: { encoded_id: 'enc-new', slug: 'new-ep' },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true }),
      });
    global.fetch = fetchMock;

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
    const statusCall = fetchMock.mock.calls.find((call) =>
      String(call[0]).includes('change-podcast-status'),
    );
    expect(statusCall?.[1]?.body).toContain('"status":"inactive"');
  });

  it('omits a future publish_date on submit so WP does not schedule', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: { encoded_id: 'enc-sched' },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true }),
      });
    global.fetch = fetchMock;

    await publishPodcastFromForm(
      {
        title: 'Scheduled ep',
        shortDescription: '',
        aboutHtml: '',
        podcastLink: '',
        publishDate: '2099-12-01',
        guests: [],
      },
      'test-token',
    );

    const createCall = fetchMock.mock.calls.find((call) =>
      String(call[0]).includes('create-podcast'),
    );
    expect(String(createCall?.[1]?.body ?? '')).not.toContain('2099');
  });

  it('saves draft with draft status', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: { encoded_id: 'enc-draft' },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true }),
      });
    global.fetch = fetchMock;

    await savePodcastFromForm(
      {
        mode: 'draft',
        title: 'Draft episode',
        shortDescription: '',
        aboutHtml: '',
        podcastLink: '',
        publishDate: '',
        guests: [],
      },
      'test-token',
    );

    const statusCall = fetchMock.mock.calls.find((call) =>
      String(call[0]).includes('change-podcast-status'),
    );
    expect(statusCall?.[1]?.body).toContain('"status":"draft"');
  });

  it('rolls back create when draft status change fails', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: { encoded_id: 'enc-orphan' },
        }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: async () => ({ status_code: 400, error: 'Invalid status' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true }),
      });
    global.fetch = fetchMock;

    await expect(
      savePodcastFromForm(
        {
          mode: 'draft',
          title: 'Orphan episode',
          shortDescription: '',
          aboutHtml: '',
          podcastLink: '',
          publishDate: '',
          guests: [],
        },
        'test-token',
      ),
    ).rejects.toThrow(/Invalid status|400/i);

    expect(
      fetchMock.mock.calls.some((call) =>
        String(call[0]).includes('delete-post'),
      ),
    ).toBe(true);
  });

  it('changes write status', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true }),
    });
    await expect(
      changePodcastWriteStatus({
        postId: 'enc-1',
        status: 3,
        token: 'test-token',
      }),
    ).resolves.toBeUndefined();
    const statusCall = (global.fetch as jest.Mock).mock.calls[0];
    expect(statusCall?.[1]?.body).toContain('"status":"inactive"');
  });

  it('maps write reject to draft', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true }),
    });
    await expect(
      changePodcastWriteStatus({
        postId: 'enc-1',
        status: 2,
        token: 'test-token',
      }),
    ).resolves.toBeUndefined();
    const statusCall = (global.fetch as jest.Mock).mock.calls[0];
    expect(statusCall?.[1]?.body).toContain('"status":"draft"');
    expect(statusCall?.[1]?.body).not.toContain('"status":"rejected"');
  });
});
