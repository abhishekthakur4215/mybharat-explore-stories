'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type TouchEvent,
  type TransitionEvent,
} from 'react';

import type { CommunityMoment } from '@/data/moments';

import { MomentReelCard } from './MomentReelCard';
import styles from './moments.module.css';

const CARD_GAP = 16;
/** Clones on each side; must be >= the max number of cards visible at once. */
const CLONE_BUFFER = 4;
const AUTO_ADVANCE_MS = 4500;
const SWIPE_THRESHOLD = 48;
const TRANSITION_MS = 450;
/**
 * `transitionend` does not fire when the transition is skipped (reduced motion,
 * background tab, unmeasured track, same position). Settle the slide anyway.
 */
const SETTLE_FALLBACK_MS = TRANSITION_MS + 150;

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
  getMomentHref = (moment) => `/moments/${moment.id}`,
  autoAdvance = true,
  className,
}: MomentsCarouselProps) {
  const count = moments.length;
  const realStart = CLONE_BUFFER;

  // Clones are built by wrapping indexes, so the buffer is always full even
  // when there are fewer reels than CLONE_BUFFER (slice() would leave gaps).
  const extendedMoments = useMemo(() => {
    if (count === 0) return [];
    const at = (index: number) => moments[((index % count) + count) % count];
    return [
      ...Array.from({ length: CLONE_BUFFER }, (_, i) => at(i - CLONE_BUFFER)),
      ...moments,
      ...Array.from({ length: CLONE_BUFFER }, (_, i) => at(i)),
    ];
  }, [moments, count]);

  const [trackIndex, setTrackIndexState] = useState(realStart);
  const [withTransition, setWithTransition] = useState(false);
  const [cardWidth, setCardWidth] = useState(0);
  /** Slide (index in `extendedMoments`) whose video is playing; auto-slide waits for it. */
  const [playingSlide, setPlayingSlideState] = useState<number | null>(null);
  const playingSlideRef = useRef<number | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const touchStartX = useRef<number | null>(null);
  const autoTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Refs so the auto-advance interval never reads stale state. */
  const trackIndexRef = useRef(realStart);
  const isAnimatingRef = useRef(false);
  const cardWidthRef = useRef(0);

  const setTrackIndex = useCallback((index: number) => {
    trackIndexRef.current = index;
    setTrackIndexState(index);
  }, []);

  /** Map any track index back onto the real (non-clone) range. */
  const normalizeIndex = useCallback(
    (index: number) =>
      count === 0
        ? realStart
        : realStart + (((index - realStart) % count) + count) % count,
    [count, realStart],
  );

  useEffect(() => {
    let rafId = 0;

    const measure = () => {
      if (!containerRef.current) return;

      const width = containerRef.current.offsetWidth;
      if (width <= 0) {
        rafId = requestAnimationFrame(measure);
        return;
      }

      const perView = window.innerWidth <= 767 ? 1.5 : visibleCount;
      const nextWidth = (width - CARD_GAP * (perView - 1)) / perView;
      cardWidthRef.current = nextWidth;
      setCardWidth(nextWidth);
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

  const realIndex = count === 0 ? 0 : normalizeIndex(trackIndex) - realStart;

  const translateX = cardWidth > 0 ? -(trackIndex * (cardWidth + CARD_GAP)) : 0;

  const clearSettleTimer = useCallback(() => {
    if (settleTimerRef.current) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
  }, []);

  /** End of a slide: if we landed on a clone, jump (without animation) to the real card. */
  const settle = useCallback(() => {
    clearSettleTimer();
    isAnimatingRef.current = false;
    const current = trackIndexRef.current;
    const normalized = normalizeIndex(current);
    if (normalized !== current) {
      setWithTransition(false);
      setTrackIndex(normalized);
    }
  }, [clearSettleTimer, normalizeIndex, setTrackIndex]);

  const onTransitionEnd = useCallback(
    (event: TransitionEvent<HTMLDivElement>) => {
      // Card hover transitions bubble up here too; only the track's own slide counts.
      if (event.target !== event.currentTarget) return;
      if (event.propertyName !== 'transform') return;
      settle();
    },
    [settle],
  );

  useEffect(() => {
    if (!withTransition) {
      const frame = requestAnimationFrame(() => {
        requestAnimationFrame(() => setWithTransition(true));
      });

      return () => cancelAnimationFrame(frame);
    }
  }, [withTransition]);

  const slideTo = useCallback(
    (getTarget: (current: number) => number) => {
      if (count === 0 || isAnimatingRef.current) return;
      const target = getTarget(trackIndexRef.current);

      // Nothing will animate when the track is unmeasured or the tab is hidden,
      // so move straight to the real card instead of drifting into the clones.
      if (cardWidthRef.current <= 0 || document.hidden) {
        setWithTransition(false);
        setTrackIndex(normalizeIndex(target));
        return;
      }

      isAnimatingRef.current = true;
      setWithTransition(true);
      setTrackIndex(target);
      clearSettleTimer();
      settleTimerRef.current = setTimeout(settle, SETTLE_FALLBACK_MS);
    },
    [count, clearSettleTimer, normalizeIndex, setTrackIndex, settle],
  );

  const goNext = useCallback(() => slideTo((current) => current + 1), [slideTo]);
  const goPrev = useCallback(() => slideTo((current) => current - 1), [slideTo]);
  const goTo = useCallback(
    (index: number) => slideTo(() => realStart + index),
    [slideTo, realStart],
  );

  /** Latest goNext for the interval (avoids a stale closure). */
  const goNextRef = useRef(goNext);
  useEffect(() => {
    goNextRef.current = goNext;
  }, [goNext]);

  const resetAuto = useCallback(() => {
    if (!autoAdvance) return;

    if (autoTimerRef.current) {
      clearInterval(autoTimerRef.current);
    }

    autoTimerRef.current = setInterval(() => {
      // Browsers throttle (not stop) timers in background tabs; don't slide there.
      if (document.hidden) return;
      // Hold still while a reel is playing on its card.
      if (playingSlideRef.current !== null) return;
      goNextRef.current();
    }, AUTO_ADVANCE_MS);
  }, [autoAdvance]);

  const setPlayingSlide = useCallback((slide: number | null) => {
    playingSlideRef.current = slide;
    setPlayingSlideState(slide);
  }, []);

  const handlePlayingChange = (slide: number, playing: boolean) => {
    if (playing) {
      setPlayingSlide(slide);
      return;
    }
    if (playingSlideRef.current !== slide) return;
    setPlayingSlide(null);
    // Paused or finished: wait a full interval before the next slide.
    resetAuto();
  };

  /** Manual navigation stops the playing reel, then moves as usual. */
  const stopPlayback = () => {
    if (playingSlideRef.current !== null) setPlayingSlide(null);
  };

  useEffect(() => {
    resetAuto();
    return () => {
      if (autoTimerRef.current) {
        clearInterval(autoTimerRef.current);
      }
    };
  }, [resetAuto]);

  // Returning to the tab: finish any slide whose transitionend was lost.
  useEffect(() => {
    const onVisibilityChange = () => {
      if (!document.hidden) settle();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () =>
      document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [settle]);

  useEffect(() => clearSettleTimer, [clearSettleTimer]);

  const handleArrowClick = (action: () => void) => {
    stopPlayback();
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
      stopPlayback();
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
    <div
      className={`ux4g-carousel ${styles.carouselRoot}${className ? ` ${className}` : ''}`}
      data-ux4g-init="true"
    >
      <div
        ref={containerRef}
        className={`ux4g-carousel-viewport ${styles.carouselViewport}`}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        role="region"
        aria-label="Moments carousel"
        aria-roledescription="carousel"
      >
        <div
          className={`ux4g-carousel-slides ${styles.cardsTrack}`}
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
              className={`ux4g-carousel-slide ${styles.cardSlot}`}
              style={cardWidth > 0 ? { width: `${cardWidth}px` } : undefined}
            >
              <MomentReelCard
                moment={moment}
                href={getMomentHref(moment)}
                isPlaying={playingSlide === index}
                onPlayingChange={(playing) => handlePlayingChange(index, playing)}
              />
            </div>
          ))}
        </div>
      </div>

      <div className={styles.navRow} aria-label="Carousel navigation">
        <button
          type="button"
          className={`ux4g-carousel-arrow ux4g-carousel-arrow-prev ${styles.navArrow}`}
          onClick={() => handleArrowClick(goPrev)}
          aria-label="Previous moment"
        >
          <ChevronLeftIcon />
        </button>

        <div
          className={`ux4g-carousel-pagination ${styles.dots}`}
          role="tablist"
          aria-label="Moment slides"
        >
          {moments.map((_, index) => (
            <button
              key={index}
              type="button"
              role="tab"
              className={`ux4g-carousel-dot ${styles.dot}${index === realIndex ? ' is-active' : ''}`}
              onClick={() => {
                stopPlayback();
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
          className={`ux4g-carousel-arrow ux4g-carousel-arrow-next ${styles.navArrow}`}
          onClick={() => handleArrowClick(goNext)}
          aria-label="Next moment"
        >
          <ChevronRightIcon />
        </button>
      </div>
    </div>
  );
}
