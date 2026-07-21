'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

/**
 * App Router soft navigations (especially /podcasts/[id] → another id)
 * can keep the previous scroll offset. Always start detail/list pages at top.
 */
export function ScrollToTop() {
  const pathname = usePathname();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname]);

  return null;
}
