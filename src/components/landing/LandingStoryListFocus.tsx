'use client';

import { useEffect } from 'react';

import {
  clearStoryListFocusFromNav,
  focusStoryListElementId,
  normalizeStoryListFragment,
  readFocusStoryFromNav,
  restoreReelReturnScroll,
} from '@/lib/id-crypto/storyListFocus';

/** Scroll landing page back to where the user was after returning from detail. */
export function LandingStoryListFocus() {
  // Reels: same scroll spot as before opening the reel.
  useEffect(() => restoreReelReturnScroll(), []);

  useEffect(() => {
    normalizeStoryListFragment();
    const target = readFocusStoryFromNav();
    if (!target) return;

    const elementId = focusStoryListElementId(target);
    const el = document.getElementById(elementId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    clearStoryListFocusFromNav();
  }, []);

  return null;
}
