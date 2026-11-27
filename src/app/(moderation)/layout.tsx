'use client';

import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

import { ProtectedRouteGate } from '@/components/auth/ProtectedRouteGate';
import AdminHeader from '@/components/ui/AdminHeader';
import adminHeaderStyles from '@/components/ui/AdminHeader.module.css';
import { ModerationDecisionsProvider } from '@/contexts/ModerationDecisionsContext';
import { baseUrl } from '@/constants/constants';
import { useApp } from '@/contexts/context';
import { getYouthProfile } from '@/services/user.service';
import { isLocalOrUnsetBaseUrl } from '@/lib/auth/route-guard';

type ModerationLayoutProps = {
  children: ReactNode;
};

/**
 * Moderation route group — profile refresh + protected gate before rendering children.
 *
 * Once allowed in, every moderation page (pending, approved, featured, review)
 * renders the admin header (same as the blog repo's Blogs Dashboard) instead of
 * the public header/footer, which PublicSiteChrome skips for these paths.
 * The wrapper is a <div> (not <main>) because each page renders its own
 * <main id="main-content"> for the skip link.
 */
export default function ModerationLayout({ children }: ModerationLayoutProps) {
  const { login, user } = useApp();
  const pathname = usePathname();
  const statusMessage = (pathname ?? '').includes('/review-submission')
    ? 'Fetching submission details. Please wait.'
    : 'Please wait while we load this page.';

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

  return (
    <ModerationDecisionsProvider>
      <ProtectedRouteGate
        requireAdmin
        adminDeniedAction="yuva-unauthorized"
        statusMessage={statusMessage}
      >
        <div className={adminHeaderStyles.shell}>
          <AdminHeader />
          <div className={adminHeaderStyles.shellContent}>{children}</div>
        </div>
      </ProtectedRouteGate>
    </ModerationDecisionsProvider>
  );
}
