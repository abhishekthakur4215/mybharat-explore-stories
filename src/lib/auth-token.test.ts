import Cookies from 'js-cookie';

import { authHeadersFromToken, podcastAuthHeadersFromToken, readAuthToken, readDevOnlyEnvToken } from '@/lib/auth-token';

jest.mock('js-cookie', () => ({
  get: jest.fn<string | undefined, [name?: string]>(),
}));

describe('auth-token', () => {
<<<<<<< HEAD
  const getCookie = Cookies.get as unknown as jest.Mock<
    string | undefined,
    [string?]
  >;
=======
  const cookies = Cookies as unknown as {
    get: jest.Mock<string | undefined, [name?: string]>;
  };
>>>>>>> 9de1d47ae17c0f11e65029295478239598539bea

  beforeEach(() => {
    getCookie.mockReset();
  });

  it('prefers explicit token over cookie and env fallback', () => {
<<<<<<< HEAD
    getCookie.mockReturnValue('cookie-token');
=======
    cookies.get.mockImplementation((name?: string) =>
      name === 'token' ? 'cookie-token' : undefined,
    );
>>>>>>> 9de1d47ae17c0f11e65029295478239598539bea
    expect(readAuthToken('  explicit  ', 'env-token')).toBe('explicit');
  });

  it('reads browser cookie when no explicit token', () => {
<<<<<<< HEAD
    getCookie.mockReturnValue('  cookie-token  ');
=======
    cookies.get.mockImplementation((name?: string) =>
      name === 'token' ? '  cookie-token  ' : undefined,
    );
>>>>>>> 9de1d47ae17c0f11e65029295478239598539bea
    expect(readAuthToken(undefined, 'env-token')).toBe('cookie-token');
  });

  it('falls back to env when cookie is missing', () => {
<<<<<<< HEAD
    getCookie.mockReturnValue(undefined);
=======
    cookies.get.mockImplementation(() => undefined);
>>>>>>> 9de1d47ae17c0f11e65029295478239598539bea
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
<<<<<<< HEAD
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
=======
    const nodeEnv = jest.replaceProperty(process.env, 'NODE_ENV', 'production');
    expect(readDevOnlyEnvToken('FEATURED_API_TOKEN')).toBe('');
    nodeEnv.restore();
>>>>>>> 9de1d47ae17c0f11e65029295478239598539bea
  });
});
