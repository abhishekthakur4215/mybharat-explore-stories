'use client';

import { useEffect, useState } from 'react';
import { getPlatformHomeUrl, PLATFORM_HOME_URL } from '@/constants/constants';

/** Resolves platform home from the current hostname after mount (fixes baked-in localhost env). */
export function usePlatformHomeUrl(): string {
  const [homeUrl, setHomeUrl] = useState(() =>
    typeof window !== 'undefined'
      ? getPlatformHomeUrl(window.location.hostname)
      : PLATFORM_HOME_URL,
  );

  useEffect(() => {
    setHomeUrl(getPlatformHomeUrl(window.location.hostname));
  }, []);

  return homeUrl;
}
