'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type TouchEvent,
} from 'react';

import type { CommunityMoment } from '@/data/moments';

import { MomentReelCard } from './MomentReelCard';
import styles from './moments.module.css';

const CARD_GAP = 16;
const CLONE_BUFFER = 4;
const AUTO_ADVANCE_MS = 4500;
const SWIPE_THRESHOLD = 48;

type MomentsCarouselProps = {
  moments: CommunityMoment[];
  visibleCount?: number;
  getMomentHref?: (moment: CommunityMoment) => string;
  autoAdvance?: boolean;
  className?: string;
};

function ChevronLeftIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" width="18" height="18" aria-hidden="true">
      <path
        d="M15 18l-6-6 6-6"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ChevronRightIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" width="18" height="18" aria-hidden="true">
      <path
        d="M9 18l6-6-6-6"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function MomentsCarousel({
  moments,
  visibleCount = 4,
  getMomentHref = (moment) => `/success-stories/moments/${moment.id}`,
  autoAdvance = true,
  className,
}: MomentsCarouselProps) {
  const realStart = CLONE_BUFFER;
  const realEnd = CLONE_BUFFER + moments.length - 1;

  const extendedMoments = [
    ...moments.slice(-CLONE_BUFFER),
    ...moments,
    ...moments.slice(0, CLONE_BUFFER),
  ];

  const [trackIndex, setTrackIndex] = useState(realStart);
  const [withTransition, setWithTransition] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const [cardWidth, setCardWidth] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const touchStartX = useRef<number | null>(null);
  const autoTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    setTrackIndex(realStart);
    setWithTransition(false);
    setIsAnimating(false);
  }, [moments.length, realStart]);

  useEffect(() => {
    let rafId = 0;

    const measure = () => {
      if (!containerRef.current) return;

      const width = containerRef.current.offsetWidth;
      if (width <= 0) {
        rafId = requestAnimationFrame(measure);
        return;
      }

      const count = window.innerWidth <= 767 ? 1.5 : visibleCount;
      setCardWidth((width - CARD_GAP * (count - 1)) / count);
    };

    measure();

    const observer = new ResizeObserver(measure);
    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          measure();
        }
      },
      { threshold: 0.01 },
    );

    if (containerRef.current) {
      intersectionObserver.observe(containerRef.current);
    }

    window.addEventListener('resize', measure);

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      intersectionObserver.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [visibleCount]);

  const realIndex =
    ((trackIndex - realStart) % moments.length + moments.length) % moments.length;

  const translateX = cardWidth > 0 ? -(trackIndex * (cardWidth + CARD_GAP)) : 0;

  const onTransitionEnd = useCallback(() => {
    setIsAnimating(false);

    if (trackIndex > realEnd) {
      setWithTransition(false);
      setTrackIndex(realStart + (trackIndex - realEnd - 1));
      return;
    }

    if (trackIndex < realStart) {
      setWithTransition(false);
      setTrackIndex(realEnd - (realStart - trackIndex - 1));
    }
  }, [trackIndex, realEnd, realStart]);

  useEffect(() => {
    if (!withTransition) {
      const frame = requestAnimationFrame(() => {
        requestAnimationFrame(() => setWithTransition(true));
      });

      return () => cancelAnimationFrame(frame);
    }
  }, [withTransition]);

  const advance = useCallback(
    (direction: 1 | -1) => {
      if (isAnimating || moments.length === 0) return;
      setIsAnimating(true);
      setWithTransition(true);
      setTrackIndex((current) => current + direction);
    },
    [isAnimating, moments.length],
  );

  const goNext = useCallback(() => advance(1), [advance]);
  const goPrev = useCallback(() => advance(-1), [advance]);

  const goTo = useCallback(
    (index: number) => {
      if (isAnimating) return;
      setIsAnimating(true);
      setWithTransition(true);
      setTrackIndex(realStart + index);
    },
    [isAnimating, realStart],
  );

  const resetAuto = useCallback(() => {
    if (!autoAdvance) return;

    if (autoTimerRef.current) {
      clearInterval(autoTimerRef.current);
    }

    autoTimerRef.current = setInterval(() => {
      setIsAnimating(true);
      setWithTransition(true);
      setTrackIndex((current) => current + 1);
    }, AUTO_ADVANCE_MS);
  }, [autoAdvance]);

  useEffect(() => {
    resetAuto();
    return () => {
      if (autoTimerRef.current) {
        clearInterval(autoTimerRef.current);
      }
    };
  }, [resetAuto]);

  const handleArrowClick = (action: () => void) => {
    resetAuto();
    action();
  };

  const onTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    touchStartX.current = event.touches[0]?.clientX ?? null;
  };

  const onTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    if (touchStartX.current === null) return;

    const diff = touchStartX.current - (event.changedTouches[0]?.clientX ?? 0);

    if (Math.abs(diff) > SWIPE_THRESHOLD) {
      resetAuto();
      if (diff > 0) {
        goNext();
      } else {
        goPrev();
      }
    }

    touchStartX.current = null;
  };

  if (moments.length === 0) {
    return null;
  }

  return (
    <div className={className ? `${styles.carouselRoot} ${className}` : styles.carouselRoot}>
      <div
        ref={containerRef}
        className={styles.carouselViewport}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        role="region"
        aria-label="Moments carousel"
        aria-roledescription="carousel"
      >
        <div
          className={styles.cardsTrack}
          style={{
            transform: `translateX(${translateX}px)`,
            transition: withTransition
              ? 'transform 0.45s cubic-bezier(0.25, 0.46, 0.45, 0.94)'
              : 'none',
          }}
          onTransitionEnd={onTransitionEnd}
        >
          {extendedMoments.map((moment, index) => (
            <div
              key={`${moment.id}-${index}`}
              className={styles.cardSlot}
              style={cardWidth > 0 ? { width: `${cardWidth}px` } : undefined}
            >
              <MomentReelCard moment={moment} href={getMomentHref(moment)} />
            </div>
          ))}
        </div>
      </div>

      <div className={styles.navRow} aria-label="Carousel navigation">
        <button
          type="button"
          className={styles.navArrow}
          onClick={() => handleArrowClick(goPrev)}
          aria-label="Previous moment"
        >
          <ChevronLeftIcon />
        </button>

        <div className={styles.dots} role="tablist" aria-label="Moment slides">
          {moments.map((_, index) => (
            <button
              key={index}
              type="button"
              role="tab"
              className={`${styles.dot} ${index === realIndex ? styles.dotActive : ''}`}
              onClick={() => {
                resetAuto();
                goTo(index);
              }}
              aria-selected={index === realIndex}
              aria-label={`Go to moment ${index + 1}`}
            />
          ))}
        </div>

        <button
          type="button"
          className={styles.navArrow}
          onClick={() => handleArrowClick(goNext)}
          aria-label="Next moment"
        >
          <ChevronRightIcon />
        </button>
      </div>
    </div>
  );
}
