'use client';

import type { MouseEvent, ReactNode } from 'react';

import {
  JOURNEYS_SECTION_HREF,
  scrollToJourneysSection,
} from '@/lib/scroll-to-journeys';

type ScrollToJourneysCtaProps = {
  className?: string;
  children: ReactNode;
};

/** Scrolls to Journeys That Inspire — same target as hero Explore Stories. */
export function ScrollToJourneysCta({
  className,
  children,
}: ScrollToJourneysCtaProps) {
  function onClick(event: MouseEvent<HTMLAnchorElement>) {
    event.preventDefault();
    scrollToJourneysSection();
  }

  return (
    <a href={JOURNEYS_SECTION_HREF} className={className} onClick={onClick}>
      {children}
    </a>
  );
}
