import {
  fetchPodcastNonces,
  incrementPodcastViews,
  loadPodcastComments,
  parseCommentItemsFromHtml,
  submitPodcastComment,
} from '@/lib/api/podcast-engagement';

describe('podcast-engagement API', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('parses comment HTML', () => {
    const items = parseCommentItemsFromHtml(
      '<div class="comment-content">Nice episode</div>',
    );
    expect(items).toEqual(['Nice episode']);
  });

  it('loads comments via AJAX', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      text: async () => '<div class="comment-content">Hello</div>',
    });

    const html = await loadPodcastComments({ postId: 123 });
    expect(html).toContain('Hello');
  });

  it('bootstraps nonces from SEO payload', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        comment_nonce: 'comment-nonce',
        view_nonce: 'view-nonce',
        data: { slug: 'ep-1', title: 'Episode' },
      }),
    });

    const nonces = await fetchPodcastNonces('ep-1', 123);
    expect(nonces.commentNonce).toBe('comment-nonce');
    expect(nonces.viewNonce).toBe('view-nonce');
  });

  it('submits a comment', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true }),
    });

    await expect(
      submitPodcastComment({
        postId: 123,
        comment: 'Great',
        nonce: 'comment-nonce',
        token: 'test-token',
      }),
    ).resolves.toMatchObject({ success: true });
  });

  it('uses the HTML page as a nonce fallback and caches parsed nonces', async () => {
    const fetch = jest
      .fn()
      .mockResolvedValueOnce({ ok: false })
      .mockResolvedValueOnce({
        ok: true,
        text: async () =>
          '<input name="_ajax_nonce" value="comment123"><span>view_nonce "view456"</span>',
      });
    global.fetch = fetch;

    await expect(fetchPodcastNonces('fallback-episode', 991)).resolves.toEqual({
      commentNonce: 'comment123',
      viewNonce: 'view456',
    });
    await fetchPodcastNonces('fallback-episode', 991);

    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('caches nonces returned directly by the SEO response', async () => {
    const fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        comment_nonce: 'comment789',
        view_nonce: 'view987',
      }),
    });
    global.fetch = fetch;

    const first = await fetchPodcastNonces('cached-episode', 992);
    const second = await fetchPodcastNonces('cached-episode', 992);

    expect(second).toBe(first);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('rejects comment loads on HTTP errors', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 503,
    });

    await expect(loadPodcastComments({ postId: 7 })).rejects.toThrow(
    'Failed to load comments (503)',
    );
  });

  it('requires authentication before submitting a comment', async () => {
    const fetch = jest.fn();
    global.fetch = fetch;

    await expect(
      submitPodcastComment({
        postId: 7,
        comment: 'hello',
        nonce: 'nonce',
      }),
    ).rejects.toThrow('Sign in to post a comment.');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('trims and caps comment content before posting', async () => {
    const fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true }),
    });
    global.fetch = fetch;
    const comment = ` ${'a'.repeat(210)} `;

    await submitPodcastComment({
      postId: 7,
      comment,
      nonce: 'nonce',
      token: 'explicit-token',
    });

    const options = fetch.mock.calls[0]?.[1] as RequestInit;
    const body = new URLSearchParams(String(options.body));
    expect(body.get('comment')).toBe('a'.repeat(200));
    expect(body.get('token')).toBe('explicit-token');
  });

  it('uses API error messages and status fallback for rejected comments', async () => {
    const fetch = jest.fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 422,
        json: async () => ({ message: 'Comment is required' }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => {
          throw new Error('not JSON');
        },
      });
    global.fetch = fetch;

    await expect(
      submitPodcastComment({
        postId: 7,
        comment: 'text',
        nonce: 'nonce',
        token: 'token',
      }),
    ).rejects.toThrow('Comment is required');
    await expect(
      submitPodcastComment({
        postId: 7,
        comment: 'text',
        nonce: 'nonce',
        token: 'token',
      }),
    ).rejects.toThrow('Comment failed (500)');
  });

  it('skips view increments without a token and returns empty for HTTP errors', async () => {
    const fetch = jest.fn();
    global.fetch = fetch;

    await expect(
      incrementPodcastViews({ postSlug: 'episode', nonce: 'nonce' }),
    ).resolves.toBe('');
    expect(fetch).not.toHaveBeenCalled();

    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 500 });
    await expect(
      incrementPodcastViews({
        postSlug: 'episode',
        nonce: 'nonce',
        token: 'token',
      }),
    ).resolves.toBe('');
  });

  it('returns view-increment response text and parses plain comment markup', async () => {
    global.fetch = jest.fn()
      .mockResolvedValueOnce({ ok: true, text: async () => '1' })
      .mockResolvedValueOnce({
        ok: true,
        text: async () => '<p>Plain fallback <strong>comment</strong></p>',
      });

    await expect(
      incrementPodcastViews({
        postSlug: 'episode',
        nonce: 'nonce',
        token: 'token',
      }),
    ).resolves.toBe('1');
    await expect(loadPodcastComments({ postId: 1 })).resolves.toContain('Plain');
    expect(parseCommentItemsFromHtml('<div><br></div>')).toEqual([]);
  });
});
