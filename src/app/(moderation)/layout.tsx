'use client';

import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';

import styles from '@/components/moderation/moderation.module.css';
import { ModerationDecisionsProvider } from '@/contexts/ModerationDecisionsContext';
import { baseUrl } from '@/constants/constants';
import { useApp } from '@/contexts/context';
import { getYouthProfile } from '@/services/user.service';

type ModerationLayoutProps = {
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
 * Moderation route group — optional auth refresh.
 * Header/Footer come from the root layout (same as landing + admin).
 */
export default function ModerationLayout({ children }: ModerationLayoutProps) {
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

  return (
    <ModerationDecisionsProvider>
      {children}
    </ModerationDecisionsProvider>
  );
}
