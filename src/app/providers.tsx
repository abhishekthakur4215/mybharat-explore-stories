'use client';

import type { ReactNode } from 'react';

import { ScrollToTop } from '@/components/ScrollToTop';
import { AppProvider } from '@/contexts/context';

export default function Providers({ children }: { children: ReactNode }) {
  return (
    <AppProvider>
      <ScrollToTop />
      {children}
    </AppProvider>
  );
}
