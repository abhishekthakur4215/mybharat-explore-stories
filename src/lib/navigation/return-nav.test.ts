import {
  consumeReturnParent,
  markReturnParent,
  normalizeReturnHref,
  resetReturnNavForTests,
} from '@/lib/navigation/return-nav';

describe('return-nav', () => {
  beforeEach(() => {
    sessionStorage.clear();
    resetReturnNavForTests();
  });

  it('normalizes absolute and relative hrefs', () => {
    expect(normalizeReturnHref('/my-stories?type=article')).toBe(
      '/my-stories?type=article',
    );
    expect(
      normalizeReturnHref('https://example.com/my-stories?type=written'),
    ).toBe('/my-stories?type=written');
  });

  it('marks and consumes a return parent once', () => {
    markReturnParent('/my-stories?type=article');
    expect(consumeReturnParent('/my-stories?type=article')).toBe(true);
    expect(consumeReturnParent('/my-stories?type=article')).toBe(false);
  });

  it('matches parents after URL normalization', () => {
    markReturnParent('https://example.com/my-stories?type=podcast');
    expect(consumeReturnParent('/my-stories?type=podcast')).toBe(true);
  });

  it('resetReturnNavForTests clears all markers', () => {
    markReturnParent('/my-stories');
    markReturnParent('/');
    resetReturnNavForTests();
    expect(consumeReturnParent('/my-stories')).toBe(false);
    expect(consumeReturnParent('/')).toBe(false);
  });
});
