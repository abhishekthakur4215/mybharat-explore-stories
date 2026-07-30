import {
  buildPlatformLogoutUrl,
  isLocalOrUnsetBaseUrl,
  isProtectedAppPath,
  PROTECTED_ROUTE_PREFIXES,
} from '@/lib/auth/route-guard';

describe('route-guard', () => {
  it('detects local platform base urls', () => {
    expect(isLocalOrUnsetBaseUrl('')).toBe(true);
    expect(isLocalOrUnsetBaseUrl('http://localhost:3000/')).toBe(true);
    expect(isLocalOrUnsetBaseUrl('https://yuva-beta.mybharats.in')).toBe(false);
  });

  it('builds platform logout url', () => {
    expect(buildPlatformLogoutUrl('https://yuva-beta.mybharats.in/')).toBe(
      'https://yuva-beta.mybharats.in/users/check_user_logout',
    );
    expect(buildPlatformLogoutUrl('http://localhost:3000')).toBe('');
  });

  it('matches protected admin and moderation paths', () => {
    expect(isProtectedAppPath('/pending-submissions')).toBe(true);
    expect(isProtectedAppPath('/create-written-story')).toBe(true);
    expect(isProtectedAppPath('/review-submission/article/1')).toBe(true);
    expect(isProtectedAppPath('/')).toBe(false);
    expect(isProtectedAppPath('/stories/abc')).toBe(false);
    expect(PROTECTED_ROUTE_PREFIXES.length).toBeGreaterThan(0);
  });
});
