'use client';

import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import Cookies from 'js-cookie';

import { isAdminUser } from '@/lib/auth/admin-access';
import { redirectToProtectedRouteLogout } from '@/lib/auth/route-guard';
import { baseUrl, successStoriesHomeUrl } from '@/constants/constants';
import { useApp } from '@/contexts/context';

type ProtectedRouteGateProps = {
  children: ReactNode;
};

const PROFILE_WAIT_MS = 8_000;

/**
 * Blocks admin/moderation children until auth + allowlist resolve.
 * Reuses the same logout redirect as existing layouts.
 */
export function ProtectedRouteGate({ children }: ProtectedRouteGateProps) {
  const { user, isLogin, isLoading, logout } = useApp();
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setTimedOut(true), PROFILE_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const token = Cookies.get('token')?.trim();
    if (!token && timedOut) {
      redirectToProtectedRouteLogout(baseUrl, successStoriesHomeUrl());
    }
  }, [timedOut]);

  useEffect(() => {
    if (isLoading && !timedOut) return;

    const token = Cookies.get('token')?.trim();
    if (!token) {
      if (timedOut) {
        redirectToProtectedRouteLogout(baseUrl, successStoriesHomeUrl());
      }
      return;
    }

    if (!isLogin || !user) {
      if (timedOut) {
        redirectToProtectedRouteLogout(baseUrl, successStoriesHomeUrl());
      }
      return;
    }

    if (!isAdminUser(user)) {
      logout();
    }
  }, [isLoading, isLogin, user, timedOut, logout]);

  const token = Cookies.get('token')?.trim();
  const ready =
    Boolean(token) && isLogin && Boolean(user) && isAdminUser(user);

  if (!ready) {
    return (
      <div
        role="status"
        aria-live="polite"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '40vh',
          color: 'var(--ux4g-color-text-secondary, #64748b)',
          fontSize: '0.95rem',
        }}
      >
        Loading…
      </div>
    );
  }

  return <>{children}</>;
}
