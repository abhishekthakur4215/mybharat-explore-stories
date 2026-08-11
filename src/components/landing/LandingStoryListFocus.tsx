'use client';

import { useEffect } from 'react';

import {
  clearStoryListFocusFromNav,
  focusStoryListElementId,
  normalizeStoryListFragment,
  readFocusStoryFromNav,
} from '@/lib/id-crypto/storyListFocus';

/** Scroll landing page to the story/article card after returning from detail. */
export function LandingStoryListFocus() {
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
