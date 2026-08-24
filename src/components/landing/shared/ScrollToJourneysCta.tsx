'use client';

import type { MouseEvent, ReactNode } from 'react';

import { JOURNEYS_ARTICLES_HREF, type JourneyTabKey } from '@/data/journeys';
import {
  JOURNEYS_SECTION_HREF,
  scrollToJourneysSection,
} from '@/lib/scroll-to-journeys';

type ScrollToJourneysCtaProps = {
  className?: string;
  children: ReactNode;
  tab?: JourneyTabKey;
};

/** Scrolls to Journeys That Inspire — same target as hero Explore Stories. */
export function ScrollToJourneysCta({
  className,
  children,
  tab,
}: ScrollToJourneysCtaProps) {
  function onClick(event: MouseEvent<HTMLAnchorElement>) {
    event.preventDefault();
    scrollToJourneysSection(tab);
  }

  const href =
    tab === 'articles' ? JOURNEYS_ARTICLES_HREF : JOURNEYS_SECTION_HREF;

  return (
    <a href={href} className={className} onClick={onClick}>
      {children}
    </a>
  );
}
