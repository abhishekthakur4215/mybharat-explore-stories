import { PODCAST_AJAX_ACTIONS } from '@/lib/api/podcast-config';

import { POST } from './route';

describe('podcast AJAX proxy route', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  function request(action: string): Request {
    return new Request('http://localhost/api/podcast-ajax', {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body: new URLSearchParams({ action, page: '2' }),
    });
  }

  it('rejects unsupported actions without contacting WordPress', async () => {
    const fetch = jest
      .spyOn(globalThis, 'fetch')
      .mockRejectedValue(new Error('Unexpected fetch in test'));

    const response = await POST(request('unexpected_action'));

    expect(response.status).toBe(400);
    await expect(response.text()).resolves.toContain('Unsupported podcast AJAX action');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('forwards allowed actions and preserves upstream response headers and status', async () => {
    const fetch = jest
      .spyOn(globalThis, 'fetch')
      .mockRejectedValue(new Error('Unexpected fetch in test'))
      .mockResolvedValueOnce(
        new Response('<div>episode</div>', {
          status: 201,
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        }),
      );

    const response = await POST(request(PODCAST_AJAX_ACTIONS.loadMore));

    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining('/wp-admin/admin-ajax.php'),
      expect.objectContaining({
        method: 'POST',
        cache: 'no-store',
        headers: expect.objectContaining({
          Accept: 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded',
        }),
      }),
    );
    expect(response.status).toBe(201);
    expect(response.headers.get('content-type')).toContain('text/html');
    expect(response.headers.get('cache-control')).toBe('no-store');
    await expect(response.text()).resolves.toContain('episode');
  });

  it('returns a gateway error when the upstream request fails', async () => {
    jest
      .spyOn(globalThis, 'fetch')
      .mockRejectedValue(new Error('upstream offline'));

    const response = await POST(request(PODCAST_AJAX_ACTIONS.loadMore));

    expect(response.status).toBe(502);
    await expect(response.text()).resolves.toBe('upstream offline');
  });

  it('uses the default content type when the upstream omits it', async () => {
    jest
      .spyOn(globalThis, 'fetch')
      .mockRejectedValue(new Error('Unexpected fetch in test'))
      .mockResolvedValueOnce(new Response(null, { status: 200 }));

    const response = await POST(request(PODCAST_AJAX_ACTIONS.loadComments));

    expect(response.headers.get('content-type')).toBe('text/html; charset=UTF-8');
  });
});
