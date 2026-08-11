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
