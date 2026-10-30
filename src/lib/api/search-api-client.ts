import { resolveSearchApiBaseUrl } from "@/lib/env";
import { fetchWithTimeout } from "@/lib/fetch-with-timeout";

type SearchApiPostOptions = {
  /** ISR cache time in seconds. */
  revalidate?: number;
  /** Skip the Next.js fetch cache. */
  noStore?: boolean;
};

export function isSearchApiConfigured(): boolean {
  return Boolean(resolveSearchApiBaseUrl());
}

function buildSearchApiUrl(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${resolveSearchApiBaseUrl()}${normalized}`;
}

export function postSearchApi(
  path: string,
  body: Record<string, unknown>,
  options?: SearchApiPostOptions,
): Promise<Response> {
  return fetchWithTimeout(buildSearchApiUrl(path), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/plain, */*",
    },
    body: JSON.stringify(body),
    ...(options?.noStore
      ? { cache: "no-store" as const }
      : options?.revalidate !== undefined
        ? { next: { revalidate: options.revalidate } }
        : {}),
  });
}
