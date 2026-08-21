import Cookies from 'js-cookie';

import { authHeadersFromToken, podcastAuthHeadersFromToken, readAuthToken, readDevOnlyEnvToken } from '@/lib/auth-token';

jest.mock('js-cookie', () => ({
  get: jest.fn(),
}));

describe('auth-token', () => {
  const cookies = Cookies as jest.Mocked<typeof Cookies>;

  beforeEach(() => {
    cookies.get.mockReset();
  });

  it('prefers explicit token over cookie and env fallback', () => {
    cookies.get.mockReturnValue('cookie-token');
    expect(readAuthToken('  explicit  ', 'env-token')).toBe('explicit');
  });

  it('reads browser cookie when no explicit token', () => {
    cookies.get.mockReturnValue('  cookie-token  ');
    expect(readAuthToken(undefined, 'env-token')).toBe('cookie-token');
  });

  it('falls back to env when cookie is missing', () => {
    cookies.get.mockReturnValue(undefined);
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
    process.env.NODE_ENV = 'production';
    expect(readDevOnlyEnvToken('FEATURED_API_TOKEN')).toBe('');
    process.env.NODE_ENV = previous;
  });
});
