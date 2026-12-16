import {
  replaceBrowserSearchParams,
  replaceBrowserUrl,
} from './replace-browser-url';

describe('browser URL replacement helpers', () => {
  beforeEach(() => {
    window.history.replaceState({}, '', '/stories/42?tab=all#story');
  });

  it('replaces the address bar without retaining a hash fragment', () => {
    const replaceState = jest.spyOn(window.history, 'replaceState');
    const url = new URL('https://example.test/moments/8?page=2#ignored');

    replaceBrowserUrl(url);

    expect(replaceState).toHaveBeenCalledWith({}, '', '/moments/8?page=2');
    expect(window.location.pathname).toBe('/moments/8');
    expect(window.location.search).toBe('?page=2');
    expect(window.location.hash).toBe('');
  });

  it('mutates a copy of the current search parameters', () => {
    replaceBrowserSearchParams((params) => {
      params.set('tab', 'podcasts');
      params.append('filter', 'featured');
    });

    expect(window.location.pathname).toBe('/stories/42');
    expect(window.location.search).toBe('?tab=podcasts&filter=featured');
    expect(window.location.hash).toBe('');
  });
});
