import Cookies from 'js-cookie';

import {
  redirectActivityCookie,
  redirectFlagAcceptValue,
  redirectFlagCookie,
  redirectUrlCookie,
} from '@/constants/constants';

const ALLOWED_REDIRECT_SUFFIXES = ['.mybharats.in', '.mybharat.gov.in'] as const;

function hostnameMatchesAllowedSuffix(hostname: string, suffix: string): boolean {
  const bare = suffix.slice(1);
  return hostname === bare || hostname.endsWith(suffix);
}

function resolveSharedCookieDomain(): string | undefined {
  if (typeof window === 'undefined') {
    return undefined;
  }

  const host = window.location.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    /^\d+\.\d+\.\d+\.\d+$/.test(host)
  ) {
    return undefined;
  }

  for (const suffix of ALLOWED_REDIRECT_SUFFIXES) {
    if (hostnameMatchesAllowedSuffix(host, suffix)) {
      return suffix;
    }
  }

  return undefined;
}

export function isAllowedRedirect(url: string): boolean {
  if (typeof window === 'undefined') {
    return false;
  }

  try {
    const parsed = new URL(url, window.location.origin);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      const hostname = parsed.hostname.toLowerCase();
      if (parsed.origin === window.location.origin) {
        return true;
      }
      return ALLOWED_REDIRECT_SUFFIXES.some((suffix) =>
        hostnameMatchesAllowedSuffix(hostname, suffix),
      );
    }
    return false;
  } catch {
    return false;
  }
}

export function setPostLoginRedirectCookies(
  redirectUrl?: string,
  activityId?: string,
): void {
  if (typeof window === 'undefined') {
    return;
  }

  const url = String(redirectUrl || window.location.href).trim();
  if (url && isAllowedRedirect(url)) {
    const domain = resolveSharedCookieDomain();
    const opts: Cookies.CookieAttributes = {
      path: '/',
      expires: 1,
      sameSite: 'Lax',
      secure: window.location.protocol === 'https:',
      ...(domain ? { domain } : {}),
    };

    Cookies.set(redirectFlagCookie, redirectFlagAcceptValue, opts);
    Cookies.set(redirectUrlCookie, url, opts);
    if (activityId) {
      Cookies.set(redirectActivityCookie, String(activityId), opts);
    }
  }
}

export function getPostLoginRedirectCookies(): {
  flag?: string;
  url?: string;
  activityId?: string;
} {
  if (typeof window === 'undefined') {
    return {};
  }
  const url = Cookies.get(redirectUrlCookie);
  return {
    flag: Cookies.get(redirectFlagCookie),
    url: url && isAllowedRedirect(url) ? url : undefined,
    activityId: Cookies.get(redirectActivityCookie),
  };
}

export function clearPostLoginRedirectCookies(): void {
  if (typeof window === 'undefined') {
    return;
  }
  const domain = resolveSharedCookieDomain();
  const opts: Cookies.CookieAttributes = {
    path: '/',
    secure: window.location.protocol === 'https:',
    ...(domain ? { domain } : {}),
  };
  Cookies.remove(redirectFlagCookie, opts);
  Cookies.remove(redirectUrlCookie, opts);
  Cookies.remove(redirectActivityCookie, opts);
}