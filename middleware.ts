import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

import {
  buildPlatformLogoutUrl,
  isLocalOrUnsetBaseUrl,
} from '@/lib/auth/route-guard';

const PLATFORM_BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? '';

export function middleware(request: NextRequest) {
  if (isLocalOrUnsetBaseUrl(PLATFORM_BASE_URL)) {
    return NextResponse.next();
  }

  const token = request.cookies.get('token')?.value?.trim();
  if (token) {
    return NextResponse.next();
  }

  const logoutUrl = buildPlatformLogoutUrl(PLATFORM_BASE_URL);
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
    '/success-stories-management/:path*',
    '/upload-podcast/:path*',
    '/upload-media/:path*',
    '/upload-reel/:path*',
    '/pending-submissions/:path*',
    '/approved-submissions/:path*',
    '/featured-content/:path*',
    '/review-submission/:path*',
  ],
};
