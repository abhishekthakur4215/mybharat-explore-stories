import Cookies from 'js-cookie';

import { authHeadersFromToken, podcastAuthHeadersFromToken, readAuthToken, readDevOnlyEnvToken } from '@/lib/auth-token';

jest.mock('js-cookie', () => ({
  get: jest.fn<string | undefined, [name?: string]>(),
}));

describe('auth-token', () => {
  const getCookie = Cookies.get as unknown as jest.Mock<
    string | undefined,
    [name?: string]
  >;

  beforeEach(() => {
    getCookie.mockReset();
  });

  it('prefers explicit token over cookie and env fallback', () => {
<<<<<<< HEAD
    getCookie.mockImplementation((name?: string) =>
      name === 'token' ? 'cookie-token' : undefined,
    );
=======
    getCookie.mockReturnValue('cookie-token');
>>>>>>> 6c415d5ba961fab84460c1a1134a12897ff43327
    expect(readAuthToken('  explicit  ', 'env-token')).toBe('explicit');
  });

  it('reads browser cookie when no explicit token', () => {
<<<<<<< HEAD
    getCookie.mockImplementation((name?: string) =>
      name === 'token' ? '  cookie-token  ' : undefined,
    );
=======
    getCookie.mockReturnValue('  cookie-token  ');
>>>>>>> 6c415d5ba961fab84460c1a1134a12897ff43327
    expect(readAuthToken(undefined, 'env-token')).toBe('cookie-token');
  });

  it('falls back to env when cookie is missing', () => {
<<<<<<< HEAD
    getCookie.mockImplementation(() => undefined);
=======
    getCookie.mockReturnValue(undefined);
>>>>>>> 6c415d5ba961fab84460c1a1134a12897ff43327
    expect(readAuthToken(undefined, ' env-token ')).toBe('env-token');
  });

  it('builds bearer and raw token headers', () => {
    expect(authHeadersFromToken('abc')).toEqual({
      Authorization: 'Bearer abc',
      token: 'abc',
    });
  });

  it('builds podcast headers with raw token only (no Bearer)', () => {
    expect(podcastAuthHeadersFromToken('abc')).toEqual({ token: 'abc' });
  });

  it('returns empty dev token fallback in production', () => {
    const previous = process.env.NODE_ENV;
    Object.defineProperty(process.env, 'NODE_ENV', {
      value: 'production',
      configurable: true,
    });
    try {
      expect(readDevOnlyEnvToken('FEATURED_API_TOKEN')).toBe('');
    } finally {
      Object.defineProperty(process.env, 'NODE_ENV', {
        value: previous,
        configurable: true,
      });
    }
  });
});
