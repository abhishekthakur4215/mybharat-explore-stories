'use client';

import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import Cookies from 'js-cookie';

import { isAdminUser } from '@/lib/auth/admin-access';
import {
  redirectToProtectedRouteLogout,
  redirectToYuvaUnauthorizedError,
} from '@/lib/auth/route-guard';
import { baseUrl, successStoriesHomeUrl } from '@/constants/constants';
import { useApp } from '@/contexts/context';

type AdminDeniedAction = 'logout' | 'yuva-unauthorized';

type ProtectedRouteGateProps = {
  children: ReactNode;
  /**
   * When true, user must be on ADMIN_USER_IDS allowlist.
   * Used by the `(moderation)` route group layout.
   */
  requireAdmin?: boolean;
  /** Where to send non-allowlisted users when `requireAdmin` is true. */
  adminDeniedAction?: AdminDeniedAction;
  /** Shown while access is still being confirmed. */
  statusMessage?: string;
};

const PROFILE_WAIT_MS = 8_000;

/**
 * Blocks protected children until auth resolves (and optional admin allowlist).
 */
export function ProtectedRouteGate({
  children,
  requireAdmin = false,
  adminDeniedAction = 'logout',
  statusMessage = 'Please wait while we load this page.',
}: ProtectedRouteGateProps) {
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

    if (requireAdmin && !isAdminUser(user)) {
      if (adminDeniedAction === 'yuva-unauthorized') {
        redirectToYuvaUnauthorizedError();
        return;
      }
      logout();
    }
  }, [
    isLoading,
    isLogin,
    user,
    timedOut,
    logout,
    requireAdmin,
    adminDeniedAction,
  ]);

  const token = Cookies.get('token')?.trim();
  const ready =
    Boolean(token) &&
    isLogin &&
    Boolean(user) &&
    (!requireAdmin || isAdminUser(user));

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
          padding: '1.5rem',
          textAlign: 'center',
          color: 'var(--ux4g-color-text-secondary, #64748b)',
          fontSize: '1rem',
          lineHeight: 1.5,
        }}
      >
        {statusMessage}
      </div>
    );
  }

  return <>{children}</>;
}
