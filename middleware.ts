import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

import {
  buildPlatformLogoutUrl,
  getPlatformBaseUrl,
  isLocalOrUnsetBaseUrl,
} from '@/lib/auth/route-guard';

export function middleware(request: NextRequest) {
  const platformBaseUrl = getPlatformBaseUrl();
  if (isLocalOrUnsetBaseUrl(platformBaseUrl)) {
    return NextResponse.next();
  }

  const token = request.cookies.get('token')?.value?.trim();
  if (token) {
    return NextResponse.next();
  }

  const logoutUrl = buildPlatformLogoutUrl(platformBaseUrl);
  if (!logoutUrl) {
    return NextResponse.next();
  }

  const redirectTarget = new URL(logoutUrl);
  redirectTarget.searchParams.set(
    'redirect',
    request.nextUrl.pathname + request.nextUrl.search,
  );
  return NextResponse.redirect(redirectTarget);
}

export const config = {
  matcher: [
    '/create-written-story/:path*',
    '/my-stories/:path*',
    '/upload-podcast/:path*',
    '/upload-media/:path*',
    '/upload-reel/:path*',
    '/pending-submissions/:path*',
    '/approved-submissions/:path*',
    '/featured-content/:path*',
    '/review-submission/:path*',
  ],
};
