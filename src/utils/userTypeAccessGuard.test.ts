import Cookies from 'js-cookie';

import {
  enforceUserTypeAccess,
  youthProfileUserType,
} from '@/utils/userTypeAccessGuard';

describe('youthProfileUserType', () => {
  it('reads user_type / type', () => {
    expect(youthProfileUserType({ user_type: 2 })).toBe(2);
    expect(youthProfileUserType({ type: '3' })).toBe(3);
    expect(youthProfileUserType(null)).toBe(0);
    expect(youthProfileUserType({ user_type: 'x' })).toBe(0);
  });
});

describe('enforceUserTypeAccess', () => {
  it('allows matching user type without clearing cookies', () => {
    Cookies.set('token', 'keep');
    const allowed = enforceUserTypeAccess({
      currentUserType: 5,
      requiredUserType: 5,
      logoutRedirectUrl: '/logout',
    });
    expect(allowed).toBe(true);
    expect(Cookies.get('token')).toBe('keep');
  });

  it('denies mismatched user type and clears auth cookies', () => {
    Cookies.set('token', 'drop');
    Cookies.set('encryptId', 'x');
    const allowed = enforceUserTypeAccess({
      currentUserType: 1,
      requiredUserType: 5,
      logoutRedirectUrl: 'https://example.com/logout',
    });
    expect(allowed).toBe(false);
    expect(Cookies.get('token')).toBeUndefined();
    expect(Cookies.get('encryptId')).toBeUndefined();
  });
});
