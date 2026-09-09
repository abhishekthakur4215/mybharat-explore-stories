'use client';

import { useCallback, useEffect, useState } from 'react';

export const SECTION_IN_VIEW_ROOT_MARGIN = '200px 0px';

export type UseSectionInViewOptions = {
  /** IntersectionObserver rootMargin. Starts the fetch slightly before the section is on screen. */
  rootMargin?: string;
  /** Element id used for hash deep links (e.g. `journeys-section`). */
  sectionId?: string;
  /** When false, skip observing and treat the section as already visible. */
  enabled?: boolean;
};

function hashTargetsSection(sectionId: string | undefined): boolean {
  if (!sectionId || typeof window === 'undefined') return false;
  const hash = window.location.hash.replace(/^#/, '').split('?')[0];
  return hash === sectionId;
}

/**
 * Marks a section visible once it nears the viewport (or is targeted by the URL hash).
 * Does not reset when the user scrolls away.
 */
export function useSectionInView(options: UseSectionInViewOptions = {}) {
  const {
    rootMargin = SECTION_IN_VIEW_ROOT_MARGIN,
    sectionId,
    enabled = true,
  } = options;
  const [node, setNode] = useState<Element | null>(null);
  const [hasBeenVisible, setHasBeenVisible] = useState(() => !enabled);

  const ref = useCallback((element: Element | null) => {
    setNode(element);
  }, []);

  useEffect(() => {
    if (!enabled) {
      setHasBeenVisible(true);
      return;
    }
    if (hasBeenVisible) return;

    if (hashTargetsSection(sectionId)) {
      setHasBeenVisible(true);
      return;
    }

    const onHashChange = () => {
      if (hashTargetsSection(sectionId)) setHasBeenVisible(true);
    };
    window.addEventListener('hashchange', onHashChange);
    window.addEventListener('popstate', onHashChange);
    window.addEventListener('journeys:set-tab', onHashChange);

    if (!node) {
      return () => {
        window.removeEventListener('hashchange', onHashChange);
        window.removeEventListener('popstate', onHashChange);
        window.removeEventListener('journeys:set-tab', onHashChange);
      };
    }

    if (typeof IntersectionObserver === 'undefined') {
      setHasBeenVisible(true);
      return () => {
        window.removeEventListener('hashchange', onHashChange);
        window.removeEventListener('popstate', onHashChange);
        window.removeEventListener('journeys:set-tab', onHashChange);
      };
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setHasBeenVisible(true);
          observer.disconnect();
        }
      },
      { root: null, rootMargin, threshold: 0 },
    );
    observer.observe(node);

    return () => {
      observer.disconnect();
      window.removeEventListener('hashchange', onHashChange);
      window.removeEventListener('popstate', onHashChange);
      window.removeEventListener('journeys:set-tab', onHashChange);
    };
  }, [enabled, hasBeenVisible, node, rootMargin, sectionId]);

  return { ref, hasBeenVisible };
}
