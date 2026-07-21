'use client';

import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';

import { baseUrl } from '@/constants/constants';
import { useApp } from '@/contexts/context';
import { getYouthProfile } from '@/services/user.service';

import styles from '@/components/admin/management/admin-management.module.css';

type AdminLayoutProps = {
  children: ReactNode;
};

function isLocalOrUnsetBaseUrl(url: string): boolean {
  if (!url) return true;
  try {
    const host = new URL(url).hostname;
    return host === 'localhost' || host === '127.0.0.1';
  } catch {
    return true;
  }
}

/**
 * Admin route group layout — optional auth refresh.
 * Header/Footer come from the root layout (same as landing + detail pages).
 *
 * Local/UI preview: do not redirect to platform logout (that route is not
 * on this Next app). Redirect only when base URL points at a real platform host.
 */
export default function AdminLayout({ children }: AdminLayoutProps) {
  const { login } = useApp();
  const [ready, setReady] = useState(false);

  useEffect(() => {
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
          window.location.href = `${baseUrl}/users/check_user_logout`;
          return;
        }
      } catch {
        if (baseUrl && !isLocalOrUnsetBaseUrl(baseUrl)) {
          window.location.href = `${baseUrl}/users/check_user_logout`;
          return;
        }
      }
      setReady(true);
    })();
    // Intentional mount-once profile refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!ready) {
    return (
      <div className={styles.loadingShell} role="status" aria-live="polite">
        Loading…
      </div>
    );
  }

  return <>{children}</>;
}
