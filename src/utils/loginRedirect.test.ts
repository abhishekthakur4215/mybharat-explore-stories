import Cookies from 'js-cookie';

import {
  redirectActivityCookie,
  redirectFlagAcceptValue,
  redirectFlagCookie,
  redirectUrlCookie,
} from '@/constants/constants';
import {
  clearPostLoginRedirectCookies,
  getPostLoginRedirectCookies,
  isAllowedRedirect,
  setPostLoginRedirectCookies,
} from '@/utils/loginRedirect';

jest.mock('js-cookie', () => ({
  __esModule: true,
  default: {
    get: jest.fn<string | undefined, [name?: string]>(),
    set: jest.fn(),
    remove: jest.fn(),
  },
}));

describe('loginRedirect', () => {
  const cookieGet = Cookies.get as unknown as jest.Mock<
    string | undefined,
    [name?: string]
  >;

  afterEach(() => {
    cookieGet.mockReset();
    jest.mocked(Cookies.set).mockReset();
    jest.mocked(Cookies.remove).mockReset();
  });

  it('allows same-origin and MY Bharat hosts, and rejects other schemes', () => {
    expect(isAllowedRedirect('/success-stories/')).toBe(true);
    expect(isAllowedRedirect('https://yuva.mybharats.in/login')).toBe(true);
    expect(isAllowedRedirect('https://evil.example/phish')).toBe(false);
    expect(isAllowedRedirect('javascript:alert(1)')).toBe(false);
  });

  it('stores and reads only an allowed return URL', () => {
    setPostLoginRedirectCookies('https://evil.example/phish', '12');
    expect(Cookies.set).not.toHaveBeenCalled();

    setPostLoginRedirectCookies('http://localhost/success-stories/', '9');
    expect(Cookies.set).toHaveBeenCalledWith(
      redirectFlagCookie,
      redirectFlagAcceptValue,
      expect.objectContaining({ path: '/', sameSite: 'Lax', secure: false }),
    );
    expect(Cookies.set).toHaveBeenCalledWith(
      redirectActivityCookie,
      '9',
      expect.any(Object),
    );

<<<<<<< HEAD
    const getCookie = Cookies.get as unknown as jest.Mock<
      string | undefined,
      [string?]
    >;
    getCookie.mockImplementation((name?: string) => {
=======
    cookieGet.mockImplementation((name?: string) => {
>>>>>>> 9de1d47ae17c0f11e65029295478239598539bea
      if (name === redirectFlagCookie) return redirectFlagAcceptValue;
      if (name === redirectUrlCookie) {
        return 'http://localhost/success-stories/';
      }
      if (name === redirectActivityCookie) return '9';
      return undefined;
    });
    expect(getPostLoginRedirectCookies()).toEqual({
      flag: redirectFlagAcceptValue,
      url: 'http://localhost/success-stories/',
      activityId: '9',
    });
  });

  it('drops a stored URL that is no longer allowed', () => {
<<<<<<< HEAD
    const getCookie = Cookies.get as unknown as jest.Mock<
      string | undefined,
      [string?]
    >;
    getCookie.mockImplementation((name?: string) =>
=======
    cookieGet.mockImplementation((name?: string) =>
>>>>>>> 9de1d47ae17c0f11e65029295478239598539bea
      name === redirectUrlCookie ? 'https://evil.example' : undefined,
    );
    expect(getPostLoginRedirectCookies().url).toBeUndefined();
  });

  it('clears the three redirect cookies', () => {
    clearPostLoginRedirectCookies();
    expect(Cookies.remove).toHaveBeenCalledWith(
      redirectFlagCookie,
      expect.objectContaining({ path: '/' }),
    );
    expect(Cookies.remove).toHaveBeenCalledWith(
      redirectUrlCookie,
      expect.any(Object),
    );
    expect(Cookies.remove).toHaveBeenCalledWith(
      redirectActivityCookie,
      expect.any(Object),
    );
  });
});