import Cookies from 'js-cookie';

import {
  openPortalLoginWithReturn,
  portalLoginPageUrl,
  rememberLoginReturnUrl,
} from '@/utils/rememberLoginReturnUrl';
import { setPostLoginRedirectCookies } from '@/utils/loginRedirect';

jest.mock('js-cookie', () => ({
  __esModule: true,
  default: { get: jest.fn<string | undefined, [name?: string]>() },
}));

jest.mock('@/utils/loginRedirect', () => ({
  setPostLoginRedirectCookies: jest.fn(),
}));

jest.mock('@/constants/constants', () => ({
  PLATFORM_BASE_URL: 'https://platform.test',
  YUVA_API_BASE_URL: 'https://yuva.test',
}));

describe('rememberLoginReturnUrl', () => {
  const cookieGet = Cookies.get as unknown as jest.Mock<
    string | undefined,
    [name?: string]
  >;

  beforeEach(() => {
    cookieGet.mockReset();
    jest.mocked(setPostLoginRedirectCookies).mockReset();
  });

  it('portalLoginPageUrl opens login modal on portal home', () => {
    expect(portalLoginPageUrl()).toBe('https://yuva.test/#login');
  });

  it('stores an allowed return URL for a guest', () => {
    cookieGet.mockImplementation(() => undefined);
    rememberLoginReturnUrl('http://localhost:3000/success-stories/create-written-story');
    expect(setPostLoginRedirectCookies).toHaveBeenCalledWith(
      'http://localhost:3000/success-stories/create-written-story',
    );
  });

  it('does not set cookies when the user already has a token', () => {
    cookieGet.mockImplementation((name?: string) =>
      name === 'token' ? 'jwt-token' : undefined,
    );
    rememberLoginReturnUrl('http://localhost:3000/success-stories/');
    expect(setPostLoginRedirectCookies).not.toHaveBeenCalled();
  });

  it('openPortalLoginWithReturn stores the return URL before navigation', () => {
    cookieGet.mockImplementation(() => undefined);
    const navigationError = jest.spyOn(console, 'error').mockImplementation();
    openPortalLoginWithReturn('http://localhost:3000/success-stories/');
    navigationError.mockRestore();

    expect(setPostLoginRedirectCookies).toHaveBeenCalledWith(
      'http://localhost:3000/success-stories/',
    );
  });
});