'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';

import Footer from '@/components/ui/Footer';
import Header from '@/components/ui/Header';
import IdeaSubmissionWidget from '@/components/ui/Idea/IdeaSubmissionWidget';
import { IDEA_SUBMISSION_ENABLED } from '@/constants/constants';
import { isModeratorAdminPath } from '@/lib/moderator-admin-routes';

/**
 * Public header, footer and Idea widget around every page — except the
 * moderation pages (pending, approved, featured, review), whose
 * `(moderation)/layout.tsx` renders `AdminHeader` instead.
 */
export function PublicSiteChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  if (isModeratorAdminPath(pathname)) {
    return <>{children}</>;
  }

  return (
    <>
      <Header />
      {children}
      <Footer />
      {IDEA_SUBMISSION_ENABLED ? <IdeaSubmissionWidget /> : null}
    </>
  );
}
