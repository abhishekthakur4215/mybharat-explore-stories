'use client';

import type { MouseEvent } from 'react';

import { CtaArrowIcon } from '@/components/icons/CtaArrowIcon';
import { HERO_CONTENT } from '@/data/hero';

import styles from './hero.module.css';

const SCROLL_DURATION_MS = 900;
const SCROLL_OFFSET_PX = 120;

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

function scrollToJourneysSection() {
  const sectionId = HERO_CONTENT.primaryCtaHref.replace(/^#/, '');
  const section = document.getElementById(sectionId);
  if (!section) return;

  const prefersReducedMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  ).matches;

  const targetY =
    section.getBoundingClientRect().top + window.scrollY - SCROLL_OFFSET_PX;

  if (prefersReducedMotion) {
    window.scrollTo(0, targetY);
  } else {
    animateScrollTo(targetY, SCROLL_DURATION_MS);
  }

  window.history.replaceState(null, '', `#${sectionId}`);
}

type HeroExploreCtaProps = {
  className?: string;
};

export function HeroExploreCta({ className }: HeroExploreCtaProps) {
  function onClick(event: MouseEvent<HTMLAnchorElement>) {
    event.preventDefault();
    scrollToJourneysSection();
  }

  return (
    <a
      href={HERO_CONTENT.primaryCtaHref}
      className={className}
      onClick={onClick}
    >
      {HERO_CONTENT.primaryCta}
      <CtaArrowIcon size={24} onPrimary className={styles.primaryIcon} />
    </a>
  );
}
