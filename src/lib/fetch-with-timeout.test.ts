import {
  DEFAULT_FETCH_TIMEOUT_MS,
  fetchWithTimeout,
} from '@/lib/fetch-with-timeout';

describe('fetchWithTimeout', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.useRealTimers();
  });

  it('uses default timeout and returns fetch response', async () => {
    const response = new Response('ok');
    global.fetch = jest.fn().mockResolvedValue(response);

    const result = await fetchWithTimeout('https://api.test/resource');

    expect(result).toBe(response);
    expect(global.fetch).toHaveBeenCalledWith(
      'https://api.test/resource',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });

  it('throws a timeout error when the request aborts', async () => {
    jest.useFakeTimers();
    global.fetch = jest.fn(
      (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'));
          });
        }),
    );

    const pending = fetchWithTimeout('https://api.test/slow', {
      timeoutMs: 50,
    });
    const assertion = expect(pending).rejects.toThrow(
      'Request timed out after 50ms',
    );
    await jest.advanceTimersByTimeAsync(50);
    await assertion;
  });

  it('aborts when an outer signal is already aborted', async () => {
    const controller = new AbortController();
    controller.abort();
    global.fetch = jest.fn().mockRejectedValue(new DOMException('Aborted', 'AbortError'));

    await expect(
      fetchWithTimeout('https://api.test/resource', {
        signal: controller.signal,
      }),
    ).rejects.toBeInstanceOf(DOMException);
  });

  it('exposes the shared default timeout constant', () => {
    expect(DEFAULT_FETCH_TIMEOUT_MS).toBe(0);
  });

  it('propagates outer signal abort triggered while request is pending', async () => {
    const controller = new AbortController();
    global.fetch = jest.fn(
      (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('Outer Aborted', 'AbortError'));
          });
        }),
    );

    const pending = fetchWithTimeout('https://api.test/resource', {
      signal: controller.signal,
    });
    controller.abort();
    await expect(pending).rejects.toBeInstanceOf(DOMException);
  });
});
