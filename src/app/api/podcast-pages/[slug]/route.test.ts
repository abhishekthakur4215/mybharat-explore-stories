import { GET } from './route';

describe('podcast page HTML proxy route', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  function context(slug: string) {
    return { params: Promise.resolve({ slug }) };
  }

  it.each(['', '../episode', 'bad%20slug', 'x'.repeat(202)])(
    'rejects invalid podcast slug %p without fetching',
    async (slug) => {
      const fetch = jest
        .spyOn(globalThis, 'fetch')
        .mockRejectedValue(new Error('Unexpected fetch in test'));
      const response = await GET(new Request('http://localhost'), context(slug));

      expect(response.status).toBe(400);
      await expect(response.text()).resolves.toBe('Invalid podcast slug');
      expect(fetch).not.toHaveBeenCalled();
    },
  );

  it('returns sufficiently large page HTML and encodes the slug', async () => {
    const html = `<html>${'x'.repeat(1000)}</html>`;
    const fetch = jest
      .spyOn(globalThis, 'fetch')
      .mockRejectedValue(new Error('Unexpected fetch in test'))
      .mockResolvedValueOnce(
        new Response(html, {
          status: 200,
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        }),
      );

    const response = await GET(new Request('http://localhost'), context('ep-1'));

    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining('/pages/podcasts/ep-1'),
      expect.objectContaining({
        cache: 'no-store',
        headers: { Accept: 'text/html,*/*' },
      }),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/html');
    await expect(response.text()).resolves.toBe(html);
  });

  it('tries another configured host after a non-OK or short response', async () => {
    const fetch = jest
      .spyOn(globalThis, 'fetch')
      .mockRejectedValue(new Error('Unexpected fetch in test'))
      .mockResolvedValueOnce(new Response('not found', { status: 404 }))
      .mockResolvedValueOnce(new Response(`<html>${'y'.repeat(1000)}</html>`));

    const response = await GET(new Request('http://localhost'), context('episode'));

    expect(fetch).toHaveBeenCalledTimes(2);
    expect(response.status).toBe(200);
  });

  it('returns not found when all hosts fail or return short HTML', async () => {
    jest
      .spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(new Error('first host unavailable'))
      .mockResolvedValueOnce(new Response('<p>short</p>', { status: 200 }))
      .mockRejectedValue(new Error('Unexpected fetch in test'));

    const response = await GET(new Request('http://localhost'), context('episode'));

    expect(response.status).toBe(404);
    await expect(response.text()).resolves.toBe('Podcast page HTML not found');
  });
});
