import { POST } from './route';

describe('podcast list proxy route', () => {
  let fetchMock: jest.SpyInstance;

  beforeEach(() => {
    fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockRejectedValue(new Error('Unexpected fetch in test'));
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  function request(body: string, headers?: HeadersInit): Request {
    return new Request('http://localhost/api/podcast-list', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body,
    });
  }

  it('normalizes paging, status, and filters and forwards auth headers', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response('{"items":[]}', {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const response = await POST(
      request(
        JSON.stringify({
          page: -4,
          limit: 500,
          status: 1,
          category_names: ['youth', ' culture '],
          from_date: ' 2026-01-01 ',
          author_state: ['Maharashtra', '', 'Assam'],
          title: ' community ',
        }),
        { token: ' raw-token ', authorization: ' Bearer auth-token ' },
      ),
    );

    const [url, options] = fetchMock.mock.calls[0] ?? [];
    const parsedUrl = new URL(String(url));
    const headers = options?.headers as Record<string, string>;
    expect(parsedUrl.searchParams.get('page')).toBe('1');
    expect(parsedUrl.searchParams.get('limit')).toBe('100');
    expect(parsedUrl.searchParams.get('status')).toBe('active');
    expect(parsedUrl.searchParams.get('category_name')).toBe('youth, culture ');
    expect(parsedUrl.searchParams.get('from_date')).toBe('2026-01-01');
    expect(parsedUrl.searchParams.get('author_state')).toBe('Maharashtra,Assam');
    expect(parsedUrl.searchParams.get('title')).toBe('community');
    expect(headers.token).toBe('raw-token');
    expect(headers.Authorization).toBe('Bearer auth-token');
    expect(response.status).toBe(200);
    await expect(response.text()).resolves.toBe('{"items":[]}');
  });

  it('uses defaults when the request body is malformed', async () => {
    fetchMock.mockResolvedValueOnce(new Response('[]', { status: 200 }));

    await POST(request('{ invalid json'));

    const url = new URL(String(fetchMock.mock.calls[0]?.[0]));
    expect(url.searchParams.get('page')).toBe('1');
    expect(url.searchParams.get('limit')).toBe('10');
  });

  it('converts an unauthenticated WP denial to the public AJAX catalog shape', async () => {
    fetchMock
      .mockResolvedValueOnce(new Response('unauthorized', { status: 401 }))
      .mockResolvedValueOnce({
        ok: true,
        text: async () =>
          '<h1 class="episode-title"><a href="/podcasts/episode/">Episode</a></h1>',
      } as Response)
      .mockResolvedValueOnce({ ok: true, text: async () => '' } as Response);

    const response = await POST(
      request(JSON.stringify({ page: 1, limit: 5 })),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      podcasts: [{ slug: 'episode' }],
      total: 1,
      meta: { page: 1, limit: 5, totalPages: 1 },
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('preserves authenticated upstream error responses without public fallback', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response('forbidden', { status: 403 }),
    );

    const response = await POST(
      request(JSON.stringify({ page: 2 }), { authorization: 'Bearer token' }),
    );

    expect(response.status).toBe(403);
    await expect(response.text()).resolves.toBe('forbidden');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('returns a gateway error when the list service cannot be reached', async () => {
    fetchMock.mockRejectedValueOnce(new Error('upstream unavailable'));

    const response = await POST(request(JSON.stringify({})));

    expect(response.status).toBe(502);
    await expect(response.json()).resolves.toEqual({
      message: 'upstream unavailable',
    });
  });
});
