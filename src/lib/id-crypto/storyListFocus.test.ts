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
