const RETURN_NAV_STORAGE_KEY_PREFIX = 'return_nav:';

function canUseSessionStorage(): boolean {
  return typeof window !== 'undefined' && typeof sessionStorage !== 'undefined';
}

/** Normalize href to pathname + search for sessionStorage keys. */
export function normalizeReturnHref(href: string): string {
  if (/^https?:\/\//i.test(href)) {
    const url = new URL(href);
    return url.pathname + url.search;
  }
  return href.startsWith('/') ? href : `/${href}`;
}

function returnNavStorageKey(parentHref: string): string {
  return `${RETURN_NAV_STORAGE_KEY_PREFIX}${normalizeReturnHref(parentHref)}`;
}

/** Record that the next upward nav to `parentHref` should use browser back. */
export function markReturnParent(parentHref: string): void {
  if (!canUseSessionStorage()) return;
  try {
    sessionStorage.setItem(returnNavStorageKey(parentHref), '1');
  } catch {
    // Quota / private mode — ignore.
  }
}

/** Returns true when a return marker exists for `parentHref` and clears it. */
export function consumeReturnParent(parentHref: string): boolean {
  if (!canUseSessionStorage()) return false;
  try {
    const key = returnNavStorageKey(parentHref);
    const hadMarker = sessionStorage.getItem(key) === '1';
    if (hadMarker) sessionStorage.removeItem(key);
    return hadMarker;
  } catch {
    return false;
  }
}

/** Test-only: clear all return-nav markers. */
export function resetReturnNavForTests(): void {
  if (!canUseSessionStorage()) return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < sessionStorage.length; i += 1) {
      const key = sessionStorage.key(i);
      if (key?.startsWith(RETURN_NAV_STORAGE_KEY_PREFIX)) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      sessionStorage.removeItem(key);
    }
  } catch {
    // Ignore.
  }
}
