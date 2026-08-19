import {
  fetchPodcastNonces,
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
});
