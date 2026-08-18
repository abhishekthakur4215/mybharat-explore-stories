/** Optional upstream timeout helper. */
export const DEFAULT_FETCH_TIMEOUT_MS = 0;

export type FetchWithTimeoutInit = RequestInit & {
  /** Optional abort after this many ms. */
  timeoutMs?: number;
  /** Next.js ISR options (passed through when present). */
  next?: { revalidate?: number | false; tags?: string[] };
};

/**
  * `fetch` wrapper supporting optional AbortController timeout.
  * Preserves caller `signal` by aborting when either the timeout or the caller fires.
  */
export async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: FetchWithTimeoutInit = {},
): Promise<Response> {
  const { timeoutMs = 0, signal: outer, ...rest } = init;
  const controller = new AbortController();
  const timer = timeoutMs > 0 ? setTimeout(() => controller.abort(), timeoutMs) : null;

  const onOuterAbort = () => controller.abort();
  if (outer) {
    if (outer.aborted) controller.abort();
    else outer.addEventListener('abort', onOuterAbort, { once: true });
  }

  try {
    return await fetch(input, { ...rest, signal: controller.signal });
  } catch (error) {
    if (controller.signal.aborted && !outer?.aborted && timeoutMs > 0) {
      throw new Error(`Request timed out after ${timeoutMs}ms`);
    }
    throw error;
  } finally {
    if (timer) clearTimeout(timer);
    outer?.removeEventListener('abort', onOuterAbort);
  }
}
