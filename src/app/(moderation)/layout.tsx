'use client';

import type { ReactNode } from 'react';
import { useEffect } from 'react';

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
 * Moderation route group — optional auth refresh in the background.
 * Renders children immediately (no Loading shell) — same rationale as admin layout.
 */
export default function ModerationLayout({ children }: ModerationLayoutProps) {
  const { login } = useApp();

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

  return (
    <ModerationDecisionsProvider>
      {children}
    </ModerationDecisionsProvider>
  );
}
