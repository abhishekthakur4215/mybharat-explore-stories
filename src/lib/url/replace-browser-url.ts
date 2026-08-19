/** Update the address bar without triggering a Next.js navigation / RSC refetch. */
export function replaceBrowserUrl(url: URL): void {
  if (typeof window === 'undefined') return;
  window.history.replaceState({}, '', url.pathname + url.search);
}

/** Clone the current URL, mutate search params, then replace the address bar. */
export function replaceBrowserSearchParams(
  mutator: (params: URLSearchParams) => void,
): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  mutator(url.searchParams);
  replaceBrowserUrl(url);
}
