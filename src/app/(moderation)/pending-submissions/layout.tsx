'use client';

import type { ReactNode } from 'react';

import { ProtectedRouteGate } from '@/components/auth/ProtectedRouteGate';

type PendingSubmissionsLayoutProps = {
  children: ReactNode;
};

/** Non-allowlisted users are sent to Yuva `/pages/error_msg/8`. */
export default function PendingSubmissionsLayout({
  children,
}: PendingSubmissionsLayoutProps) {
  return (
    <ProtectedRouteGate requireAdmin adminDeniedAction="yuva-unauthorized">
      {children}
    </ProtectedRouteGate>
  );
}
