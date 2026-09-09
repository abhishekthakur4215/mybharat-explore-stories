import { HERO_CONTENT } from '@/data/hero';
import { isJourneyTabKey, type JourneyTabKey } from '@/data/journeys';

const SCROLL_DURATION_MS = 900;
/** Space between sticky header and the Journeys heading. */
const HEADING_GAP_PX = 16;

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function animateScrollTo(targetY: number, duration: number) {
  const startY = window.scrollY;
  const distance = targetY - startY;
  if (Math.abs(distance) < 1) return;

  const startTime = performance.now();

  function frame(now: number) {
    const elapsed = now - startTime;
    const progress = Math.min(1, elapsed / duration);
    window.scrollTo(0, startY + distance * easeInOutCubic(progress));
    if (progress < 1) {
      requestAnimationFrame(frame);
    }
  }

  requestAnimationFrame(frame);
}

/** Same destination as hero "Explore Stories". */
export const JOURNEYS_SECTION_HREF = HERO_CONTENT.primaryCtaHref;

function stickyHeaderOffsetPx(): number {
  const header = document.querySelector('.site-header-font');
  if (header instanceof HTMLElement) {
    return Math.max(0, Math.round(header.getBoundingClientRect().height));
  }
  return 72;
}

export function scrollToJourneysSection(tab?: JourneyTabKey) {
  const sectionId = JOURNEYS_SECTION_HREF.replace(/^#/, '');
  const section = document.getElementById(sectionId);
  if (!section) return;

  if (tab && isJourneyTabKey(tab)) {
    const url = new URL(window.location.href);
    url.searchParams.set('tab', tab);
    url.hash = sectionId;
    window.history.replaceState(
      null,
      '',
      `${url.pathname}${url.search}${url.hash}`,
    );
    window.dispatchEvent(new Event('hashchange'));
    window.dispatchEvent(new CustomEvent('journeys:set-tab', { detail: tab }));
  } else {
    window.history.replaceState(null, '', `#${sectionId}`);
    window.dispatchEvent(new Event('hashchange'));
  }

  const heading =
    document.getElementById(`${sectionId}-heading`) ?? section;

  const prefersReducedMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  ).matches;

  const targetY =
    heading.getBoundingClientRect().top +
    window.scrollY -
    stickyHeaderOffsetPx() -
    HEADING_GAP_PX;

  if (prefersReducedMotion) {
    window.scrollTo(0, targetY);
  } else {
    animateScrollTo(targetY, SCROLL_DURATION_MS);
  }
}
