'use client';

import type { ReactNode } from 'react';
import { useEffect } from 'react';

import { ProtectedRouteGate } from '@/components/auth/ProtectedRouteGate';
import { baseUrl } from '@/constants/constants';
import { useApp } from '@/contexts/context';
import { getYouthProfile } from '@/services/user.service';
import { isLocalOrUnsetBaseUrl } from '@/lib/auth/route-guard';

type AdminLayoutProps = {
  children: ReactNode;
};

/**
 * Author route group — any signed-in youth user (beta/prod included).
 */
export default function AdminLayout({ children }: AdminLayoutProps) {
  const { login, user } = useApp();

  useEffect(() => {
    if (user) return;

    void (async () => {
      try {
        const resUser = await Promise.race([
          getYouthProfile(),
          new Promise<null>((resolve) => {
            window.setTimeout(() => resolve(null), 8_000);
          }),
        ]);
        if (resUser) {
          await login({ youthProfile: resUser });
        } else if (baseUrl && !isLocalOrUnsetBaseUrl(baseUrl)) {
          window.location.assign(
            `${baseUrl.replace(/\/$/, '')}/users/check_user_logout`,
          );
        }
      } catch {
        if (baseUrl && !isLocalOrUnsetBaseUrl(baseUrl)) {
          window.location.assign(
            `${baseUrl.replace(/\/$/, '')}/users/check_user_logout`,
          );
        }
      }
    })();
    // Intentional mount-once profile refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <ProtectedRouteGate requireAdmin={false}>{children}</ProtectedRouteGate>;
}
