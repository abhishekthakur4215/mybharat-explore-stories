import {
  ARTICLE_LIST_FOCUS_ARTICLE_ID_KEY,
  BLOG_LIST_FOCUS_BLOG_ID_KEY,
} from '@/constants/constants';
import {
  encodeUrlId,
  resolveArticleIdParam,
  resolveBlogIdParam,
  type UrlIdKind,
} from '@/lib/id-crypto/urlIdObfuscation';

const BLOG_FRAGMENT_RE = /blog-([A-Za-z0-9_-]+)/g;
const ARTICLE_FRAGMENT_RE = /article-([A-Za-z0-9_-]+)/g;

export type StoryListFocusKind = Extract<UrlIdKind, 'blog' | 'article'>;

export type StoryListFocusTarget = {
  kind: StoryListFocusKind;
  id: number;
};

function fragmentPrefix(kind: StoryListFocusKind): string {
  return kind === 'blog' ? 'blog' : 'article';
}

function readIdFromFragmentToken(
  kind: StoryListFocusKind,
  token: string,
): number | null {
  const id =
    kind === 'blog'
      ? resolveBlogIdParam(token)
      : resolveArticleIdParam(token);
  return id > 0 ? id : null;
}

/** Map public detail href → list focus element id (without `#`). */
export function listFocusElementIdFromHref(href: string): string | null {
  const path = href.split('?')[0]?.split('#')[0]?.trim() ?? '';
  if (!path) return null;

  const storiesMatch = /^\/stories\/([^/]+)\/?$/.exec(path);
  if (storiesMatch?.[1]) {
    return `${fragmentPrefix('blog')}-${storiesMatch[1]}`;
  }

  const articlesMatch = /^\/articles\/([^/]+)\/?$/.exec(path);
  if (articlesMatch?.[1]) {
    return `${fragmentPrefix('article')}-${articlesMatch[1]}`;
  }

  return null;
}

/** Map public detail href → hash back link (`#blog-{token}` or `#article-{token}`). */
export function listFocusHashFromHref(href: string): string | null {
  const elementId = listFocusElementIdFromHref(href);
  return elementId ? `#${elementId}` : null;
}

/** Persist numeric id before navigating to detail (browser back fallback). */
export function rememberStoryListFocus(href: string, numericId: string): void {
  if (typeof window === 'undefined') return;
  const path = href.split('?')[0]?.split('#')[0]?.trim() ?? '';
  if (path.startsWith('/articles/')) {
    sessionStorage.setItem(ARTICLE_LIST_FOCUS_ARTICLE_ID_KEY, numericId);
    return;
  }
  if (path.startsWith('/stories/')) {
    sessionStorage.setItem(BLOG_LIST_FOCUS_BLOG_ID_KEY, numericId);
  }
}

function normalizeFragmentPattern(re: RegExp, prefix: string): void {
  if (typeof window === 'undefined') return;
  const hash = window.location.hash;
  re.lastIndex = 0;
  if (!hash || !re.test(hash)) return;
  re.lastIndex = 0;
  const matches = [...hash.matchAll(re)];
  if (matches.length <= 1) return;
  const lastToken = matches[matches.length - 1]?.[1];
  if (!lastToken) return;
  const { pathname, search } = window.location;
  window.history.replaceState(
    null,
    '',
    `${pathname}${search}#${prefix}-${lastToken}`,
  );
}

/** Collapse duplicate `#blog-*` / `#article-*` hash segments. */
export function normalizeStoryListFragment(): void {
  normalizeFragmentPattern(BLOG_FRAGMENT_RE, 'blog');
  normalizeFragmentPattern(ARTICLE_FRAGMENT_RE, 'article');
}

function readFocusFromHash(re: RegExp, kind: StoryListFocusKind): number | null {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash;
  re.lastIndex = 0;
  if (!hash || !re.test(hash)) return null;
  re.lastIndex = 0;
  const matches = [...hash.matchAll(re)];
  const lastToken = matches[matches.length - 1]?.[1];
  if (!lastToken) return null;
  return readIdFromFragmentToken(kind, lastToken);
}

function readFocusFromStorage(kind: StoryListFocusKind): number | null {
  if (typeof window === 'undefined') return null;
  const key =
    kind === 'blog'
      ? BLOG_LIST_FOCUS_BLOG_ID_KEY
      : ARTICLE_LIST_FOCUS_ARTICLE_ID_KEY;
  const raw = sessionStorage.getItem(key);
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** `#blog-{token}` / `#article-{token}` or sessionStorage from card click. */
export function readFocusStoryFromNav(): StoryListFocusTarget | null {
  const blogFromHash = readFocusFromHash(BLOG_FRAGMENT_RE, 'blog');
  if (blogFromHash) return { kind: 'blog', id: blogFromHash };

  const articleFromHash = readFocusFromHash(ARTICLE_FRAGMENT_RE, 'article');
  if (articleFromHash) return { kind: 'article', id: articleFromHash };

  const blogFromStorage = readFocusFromStorage('blog');
  if (blogFromStorage) return { kind: 'blog', id: blogFromStorage };

  const articleFromStorage = readFocusFromStorage('article');
  if (articleFromStorage) return { kind: 'article', id: articleFromStorage };

  return null;
}

export function focusStoryListElementId(target: StoryListFocusTarget): string {
  return `${fragmentPrefix(target.kind)}-${encodeUrlId(target.kind, target.id)}`;
}

// --- Reels: return to the same scroll spot on the landing page ---

const REEL_RETURN_SCROLL_KEY = 'reel-return-scroll';
const REEL_RETURN_MAX_AGE_MS = 30 * 60 * 1000;
const REEL_RETURN_RESTORE_MS = 4000;

type ReelReturnScroll = { sectionId: string; offset: number; savedAt: number };

let pendingReelReturn: ReelReturnScroll | null = null;
let activeReelRestores = 0;

function sectionTop(section: Element): number {
  return section.getBoundingClientRect().top + window.scrollY;
}

/**
 * Before opening a reel: save the scroll spot relative to the card's section
 * (sections lazy-load and change height, so raw scrollY is not reliable).
 */
export function rememberReelReturnScroll(from: Element): void {
  const section = from.closest('section[id]');
  if (!section) return;
  try {
    sessionStorage.setItem(
      REEL_RETURN_SCROLL_KEY,
      JSON.stringify({
        sectionId: section.id,
        offset: window.scrollY - sectionTop(section),
        savedAt: Date.now(),
      }),
    );
  } catch {
    return;
  }
  // Journeys › Reels: reopen the Reels tab on return (Journeys reads `?tab=`).
  if (section.id === 'journeys-section') {
    const url = new URL(window.location.href);
    url.searchParams.set('tab', 'reels');
    url.hash = '';
    window.history.replaceState(window.history.state, '', url);
  }
}

function takeReelReturnScroll(): ReelReturnScroll | null {
  try {
    const raw = sessionStorage.getItem(REEL_RETURN_SCROLL_KEY);
    // Nothing newly saved: reuse the spot from an interrupted run (StrictMode).
    if (!raw) return pendingReelReturn;
    sessionStorage.removeItem(REEL_RETURN_SCROLL_KEY);
    const saved = JSON.parse(raw) as ReelReturnScroll | null;
    if (!saved?.sectionId || Date.now() - saved.savedAt > REEL_RETURN_MAX_AGE_MS) {
      return null;
    }
    pendingReelReturn = saved;
    return saved;
  } catch {
    return null;
  }
}

/**
 * Back from a reel: scroll to the saved spot and hold it while lazy sections
 * load. Stops when the user scrolls or after a few seconds. Returns a cleanup.
 */
export function restoreReelReturnScroll(): () => void {
  const saved = takeReelReturnScroll();
  if (!saved) return () => {};

  const previousRestoration = window.history.scrollRestoration;
  window.history.scrollRestoration = 'manual';

  const apply = () => {
    const section = document.getElementById(saved.sectionId);
    if (section) {
      window.scrollTo({ top: sectionTop(section) + saved.offset, behavior: 'instant' });
    }
  };

  const resizeObserver = new ResizeObserver(apply);
  resizeObserver.observe(document.body);
  apply();

  const userEvents = ['wheel', 'touchstart', 'keydown', 'mousedown'] as const;
  let stopped = false;
  activeReelRestores += 1;
  const stop = (done: boolean) => {
    if (stopped) return;
    stopped = true;
    activeReelRestores -= 1;
    resizeObserver.disconnect();
    userEvents.forEach((type) => window.removeEventListener(type, finish));
    clearTimeout(timer);
    window.history.scrollRestoration = previousRestoration;
    if (done) {
      pendingReelReturn = null;
      return;
    }
    // Unmounted mid-restore: StrictMode remounts right away; otherwise forget it.
    setTimeout(() => {
      if (activeReelRestores === 0) pendingReelReturn = null;
    }, 0);
  };
  function finish() {
    stop(true);
  }

  userEvents.forEach((type) => window.addEventListener(type, finish, { passive: true }));
  const timer = setTimeout(finish, REEL_RETURN_RESTORE_MS);

  // StrictMode re-runs effects: keep the pending spot so the second run restores too.
  return () => stop(false);
}

/** Strip focus hash + sessionStorage after scroll. */
export function clearStoryListFocusFromNav(): void {
  sessionStorage.removeItem(BLOG_LIST_FOCUS_BLOG_ID_KEY);
  sessionStorage.removeItem(ARTICLE_LIST_FOCUS_ARTICLE_ID_KEY);
  if (typeof window === 'undefined') return;

  const { pathname, search, hash } = window.location;
  BLOG_FRAGMENT_RE.lastIndex = 0;
  ARTICLE_FRAGMENT_RE.lastIndex = 0;
  if (
    hash &&
    (BLOG_FRAGMENT_RE.test(hash) || ARTICLE_FRAGMENT_RE.test(hash))
  ) {
    window.history.replaceState(null, '', pathname + search);
  }
}
