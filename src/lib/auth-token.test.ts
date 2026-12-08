import Cookies from 'js-cookie';

import { authHeadersFromToken, podcastAuthHeadersFromToken, readAuthToken, readDevOnlyEnvToken } from '@/lib/auth-token';

jest.mock('js-cookie', () => ({
  get: jest.fn<string | undefined, [name?: string]>(),
}));

describe('auth-token', () => {
  const cookies = Cookies as unknown as {
    get: jest.Mock<string | undefined, [name?: string]>;
  };

  beforeEach(() => {
    cookies.get.mockReset();
  });

  it('prefers explicit token over cookie and env fallback', () => {
    cookies.get.mockImplementation((name?: string) =>
      name === 'token' ? 'cookie-token' : undefined,
    );
    expect(readAuthToken('  explicit  ', 'env-token')).toBe('explicit');
  });

  it('reads browser cookie when no explicit token', () => {
    cookies.get.mockImplementation((name?: string) =>
      name === 'token' ? '  cookie-token  ' : undefined,
    );
    expect(readAuthToken(undefined, 'env-token')).toBe('cookie-token');
  });

  it('falls back to env when cookie is missing', () => {
    cookies.get.mockImplementation(() => undefined);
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
    const nodeEnv = jest.replaceProperty(process.env, 'NODE_ENV', 'production');
    expect(readDevOnlyEnvToken('FEATURED_API_TOKEN')).toBe('');
    nodeEnv.restore();
  });
});
