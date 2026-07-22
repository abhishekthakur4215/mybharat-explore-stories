/** Default upstream timeout — mirrors `user.service.ts` axios timeout. */
export const DEFAULT_FETCH_TIMEOUT_MS = 20_000;

export type FetchWithTimeoutInit = RequestInit & {
  /** Abort after this many ms (default 20s). */
  timeoutMs?: number;
  /** Next.js ISR options (passed through when present). */
  next?: { revalidate?: number | false; tags?: string[] };
};

/**
 * `fetch` with an AbortController timeout so hung upstreams cannot stall SSR.
 * Preserves caller `signal` by aborting when either the timeout or the caller fires.
 */
export async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: FetchWithTimeoutInit = {},
): Promise<Response> {
  const { timeoutMs = DEFAULT_FETCH_TIMEOUT_MS, signal: outer, ...rest } = init;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const onOuterAbort = () => controller.abort();
  if (outer) {
    if (outer.aborted) controller.abort();
    else outer.addEventListener('abort', onOuterAbort, { once: true });
  }

  try {
    return await fetch(input, { ...rest, signal: controller.signal });
  } catch (error) {
    if (controller.signal.aborted && !outer?.aborted) {
      throw new Error(`Request timed out after ${timeoutMs}ms`);
    }
    throw error;
  } finally {
    clearTimeout(timer);
    outer?.removeEventListener('abort', onOuterAbort);
  }
}
