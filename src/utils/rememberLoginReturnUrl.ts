import Cookies from 'js-cookie';

import { PLATFORM_BASE_URL, YUVA_API_BASE_URL } from '@/constants/constants';
import { setPostLoginRedirectCookies } from '@/utils/loginRedirect';

function portalOrigin(): string {
  return (YUVA_API_BASE_URL || PLATFORM_BASE_URL || '').trim().replace(/\/$/, '');
}

/** Portal home with `#login` — opens the login modal without the registration page. */
export function portalLoginPageUrl(): string {
  const portal = portalOrigin();
  return portal ? `${portal}/#login` : '/#login';
}

/** Remember a return URL so portal login/register can send the user back after auth. */
export function rememberLoginReturnUrl(returnUrl?: string): void {
  if (typeof window === 'undefined') return;
  if (Cookies.get('token')?.trim()) return;
  const url = (returnUrl ?? window.location.href).replace(/#.*$/, '').trim();
  if (!url) return;
  setPostLoginRedirectCookies(url);
}

export function openPortalLoginWithReturn(returnUrl?: string): void {
  rememberLoginReturnUrl(returnUrl);
  window.location.href = portalLoginPageUrl();
}