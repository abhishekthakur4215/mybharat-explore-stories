import {
  ARTICLE_LIST_FOCUS_ARTICLE_ID_KEY,
  BLOG_LIST_FOCUS_BLOG_ID_KEY,
} from '@/constants/constants';
import { encodeUrlId } from '@/lib/id-crypto/urlIdObfuscation';

import {
  clearStoryListFocusFromNav,
  normalizeStoryListFragment,
  readFocusStoryFromNav,
  focusStoryListElementId,
  rememberReelReturnScroll,
  restoreReelReturnScroll,
} from './storyListFocus';

describe('storyListFocus', () => {
  beforeEach(() => {
    sessionStorage.clear();
    window.history.replaceState(null, '', '/success-stories/');
  });

  it('readFocusStoryFromNav reads blog id from sessionStorage', () => {
    sessionStorage.setItem(BLOG_LIST_FOCUS_BLOG_ID_KEY, '42');
    expect(readFocusStoryFromNav()).toEqual({ kind: 'blog', id: 42 });
  });

  it('readFocusStoryFromNav reads article id from sessionStorage', () => {
    sessionStorage.setItem(ARTICLE_LIST_FOCUS_ARTICLE_ID_KEY, '7');
    expect(readFocusStoryFromNav()).toEqual({ kind: 'article', id: 7 });
  });

  it('readFocusStoryFromNav reads obfuscated blog hash fragment', () => {
    const token = encodeUrlId('blog', 99);
    window.history.replaceState(null, '', `/success-stories/#blog-${token}`);
    expect(readFocusStoryFromNav()).toEqual({ kind: 'blog', id: 99 });
  });

  it('normalizeStoryListFragment collapses duplicate blog hash segments', () => {
    const a = encodeUrlId('blog', 1);
    const b = encodeUrlId('blog', 2);
    window.history.replaceState(null, '', `/success-stories/#blog-${a}#blog-${b}`);
    normalizeStoryListFragment();
    expect(window.location.hash).toBe(`#blog-${b}`);
  });

  it('clearStoryListFocusFromNav removes storage and hash', () => {
    sessionStorage.setItem(BLOG_LIST_FOCUS_BLOG_ID_KEY, '5');
    const token = encodeUrlId('blog', 5);
    window.history.replaceState(null, '', `/success-stories/?x=1#blog-${token}`);
    clearStoryListFocusFromNav();
    expect(sessionStorage.getItem(BLOG_LIST_FOCUS_BLOG_ID_KEY)).toBeNull();
    expect(window.location.hash).toBe('');
    expect(window.location.search).toBe('?x=1');
  });

  it('focusStoryListElementId encodes blog target', () => {
    expect(focusStoryListElementId({ kind: 'blog', id: 12 })).toBe(
      `blog-${encodeUrlId('blog', 12)}`,
    );
  });
});

describe('reel return scroll', () => {
  let sectionTopInPage = 1000;
  let section: HTMLElement;
  let card: HTMLElement;
  const scrollTo = jest.fn();

  beforeEach(() => {
    jest.useFakeTimers();
    sessionStorage.clear();
    window.history.replaceState(null, '', '/success-stories/');
    document.body.innerHTML = '';
    section = document.createElement('section');
    section.id = 'moments-section';
    card = document.createElement('a');
    section.appendChild(card);
    document.body.appendChild(section);
    sectionTopInPage = 1000;
    section.getBoundingClientRect = () =>
      ({ top: sectionTopInPage - window.scrollY }) as DOMRect;
    window.scrollTo = scrollTo as unknown as typeof window.scrollTo;
    scrollTo.mockClear();
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 1200 });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('returns to the same spot inside the section, even if the section moved', () => {
    rememberReelReturnScroll(card);

    // Back on the landing page: a section above loaded and pushed this one down.
    sectionTopInPage = 1300;
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 });
    const cleanup = restoreReelReturnScroll();

    expect(scrollTo).toHaveBeenCalledWith({ top: 1500, behavior: 'instant' });
    cleanup();
  });

  it('restores only once and stops when the user scrolls', () => {
    rememberReelReturnScroll(card);
    restoreReelReturnScroll();
    window.dispatchEvent(new Event('wheel'));

    scrollTo.mockClear();
    restoreReelReturnScroll();
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('keeps the spot for a StrictMode re-run (cleanup, then mount again)', () => {
    rememberReelReturnScroll(card);
    const cleanup = restoreReelReturnScroll();
    cleanup();

    scrollTo.mockClear();
    restoreReelReturnScroll();
    expect(scrollTo).toHaveBeenCalledWith({ top: 1200, behavior: 'instant' });
    jest.advanceTimersByTime(5000);
  });

  it('reopens the Journeys Reels tab on return', () => {
    section.id = 'journeys-section';
    rememberReelReturnScroll(card);
    expect(window.location.search).toBe('?tab=reels');
    restoreReelReturnScroll();
    jest.advanceTimersByTime(5000);
  });

  it('does nothing when no reel was opened', () => {
    restoreReelReturnScroll();
    expect(scrollTo).not.toHaveBeenCalled();
  });
});
