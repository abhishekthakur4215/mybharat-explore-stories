import {
  buildPlatformLogoutUrl,
  buildPlatformRegisterUrl,
  buildYuvaUnauthorizedErrorUrl,
  isLocalOrUnsetBaseUrl,
  isProtectedAppPath,
  PROTECTED_ROUTE_PREFIXES,
  YUVA_REGISTER_PATH,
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

  it('builds platform register url from NEXT_PUBLIC_BASE_URL', () => {
    expect(YUVA_REGISTER_PATH).toBe('/yuva_register');
    expect(
      buildPlatformRegisterUrl('https://yuva-beta.mybharats.in/'),
    ).toBe('https://yuva-beta.mybharats.in/yuva_register');
    expect(buildPlatformRegisterUrl('')).toBe('/yuva_register');
  });

  it('builds yuva unauthorized error url', () => {
    expect(
      buildYuvaUnauthorizedErrorUrl('https://yuva-beta.mybharats.in/'),
    ).toBe('https://yuva-beta.mybharats.in/pages/error_msg/8');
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
