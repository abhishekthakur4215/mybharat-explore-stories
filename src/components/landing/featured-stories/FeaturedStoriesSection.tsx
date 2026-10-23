'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react';

import { CtaArrowIcon } from '@/components/icons/CtaArrowIcon';
import { ScrollToJourneysCta } from '@/components/landing/shared/ScrollToJourneysCta';
import { FEATURED_STORIES_CONTENT } from '@/data/featured-stories';
import { useSectionInView } from '@/hooks/useSectionInView';
import { readAuthToken } from '@/lib/auth-token';
import { loadFeaturedStoriesStrip } from '@/lib/api/landing-sections';
import type { BlogStoryCard } from '@/types/blog';

import { FeaturedStoryCard } from './FeaturedStoryCard';
import styles from './featured-stories.module.css';

const MOBILE_BREAKPOINT = 767;
const COMPACT_HEIGHT = 860;

type ScrollState = {
  activeIdx: number;
  transition: number;
};

type PinMode = 'before' | 'fixed' | 'after';

type FeaturedStoriesSectionProps = {
  /** When omitted, the section fetches featured stories when it nears the viewport. */
  stories?: BlogStoryCard[];
};

function getScrollState(
  scrolled: number,
  scrollable: number,
  cardCount: number,
): ScrollState {
  if (scrollable <= 0 || cardCount <= 0) {
    return { activeIdx: 0, transition: 0 };
  }

  const progress = Math.max(0, Math.min(scrolled / scrollable, 1));
  const scaled = progress * (cardCount - 1);
  const activeIdx = Math.min(Math.floor(scaled), cardCount - 1);
  const transition = scaled - activeIdx;

  return { activeIdx, transition };
}

function getCardState(
  index: number,
  activeIdx: number,
  transition: number,
  cardCount: number,
): 'prev' | 'active' | 'next' | 'entering' | 'queued' {
  if (index < activeIdx) return 'prev';
  if (index > activeIdx + 1) return 'queued';
  if (index === activeIdx) {
    return transition > 0.01 && activeIdx < cardCount - 1
      ? 'entering'
      : 'active';
  }
  return 'next';
}

function FeaturedHeader() {
  return (
    <header className={styles.header}>
      <div className={styles.headerText}>
        <h2
          id="featured-stories-heading"
          className={`ux4g-text ux4g-fs-40 ux4g-fw-semibold ux4g-lh-52 ${styles.title}`}
        >
          {FEATURED_STORIES_CONTENT.titlePrefix}{' '}
          <span className="ux4g-text-primary">
            {FEATURED_STORIES_CONTENT.titleHighlight}
          </span>
        </h2>
        <p
          className={`ux4g-text ux4g-fs-16 ux4g-fw-regular ux4g-lh-24 ${styles.subtitle}`}
        >
          {FEATURED_STORIES_CONTENT.subtitle}
        </p>
      </div>

      <ScrollToJourneysCta
        className={`ux4g-btn ux4g-btn-primary ux4g-btn-md ${styles.viewAllBtn}`}
      >
        {FEATURED_STORIES_CONTENT.viewAllLabel}
        <CtaArrowIcon size={24} onPrimary />
      </ScrollToJourneysCta>
    </header>
  );
}

export function FeaturedStoriesSection({ stories }: FeaturedStoriesSectionProps) {
  const isControlled = stories !== undefined;
  const { ref: inViewRef, hasBeenVisible } = useSectionInView({
    sectionId: 'featured-stories',
    enabled: !isControlled,
  });
  const [loadedStories, setLoadedStories] = useState<BlogStoryCard[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasFetched, setHasFetched] = useState(isControlled);
  const [scrollState, setScrollState] = useState<ScrollState>({
    activeIdx: 0,
    transition: 0,
  });
  const [pinMode, setPinMode] = useState<PinMode>('before');
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= MOBILE_BREAKPOINT : false,
  );
  const [isCompact, setIsCompact] = useState(() =>
    typeof window !== 'undefined' ? window.innerHeight < COMPACT_HEIGHT : false,
  );
  const resolvedStories = isControlled ? stories : loadedStories;
  const cardCount = resolvedStories.length;
  const sectionRef = useRef<HTMLElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const setSectionRef = useCallback(
    (node: HTMLElement | null) => {
      sectionRef.current = node;
      inViewRef(node);
    },
    [inViewRef],
  );

  useEffect(() => {
    if (isControlled || !hasBeenVisible) return;
    let cancelled = false;
    setIsLoading(true);
    void loadFeaturedStoriesStrip(readAuthToken() || undefined).then((cards) => {
      if (cancelled) return;
      setLoadedStories(cards);
      setIsLoading(false);
      setHasFetched(true);
    });
    return () => {
      cancelled = true;
    };
  }, [hasBeenVisible, isControlled]);

  useEffect(() => {
    const section = sectionRef.current;
    const pin = pinRef.current;
    if (!section || !pin) return;

    let frame = 0;

    const update = () => {
      const mobile = window.innerWidth <= MOBILE_BREAKPOINT;
      const viewportHeight = Math.round(
        window.visualViewport?.height ?? window.innerHeight,
      );
      const compact = !mobile && viewportHeight < COMPACT_HEIGHT;
      setIsMobile(mobile);
      setIsCompact(compact);

      if (mobile || compact) {
        section.style.height = 'auto';
        pin.style.height = '';
        pin.style.position = '';
        pin.style.top = '';
        pin.style.left = '';
        pin.style.width = '';
        setPinMode('before');
        setScrollState({ activeIdx: 0, transition: 0 });
        return;
      }

      if (cardCount === 0) {
        section.style.height = 'auto';
        pin.style.position = 'relative';
        pin.style.top = '0';
        pin.style.left = '';
        pin.style.width = '100%';
        setPinMode('before');
        setScrollState({ activeIdx: 0, transition: 0 });
        return;
      }

      const viewport = viewportHeight;
      pin.style.height = `${viewport}px`;
      const scrollHeight = cardCount * viewport;
      section.style.height = `${scrollHeight}px`;

      const rect = section.getBoundingClientRect();
      const scrollable = scrollHeight - viewport;
      const scrolled = Math.max(0, Math.min(-rect.top, scrollable));

      if (rect.top > 0) {
        pin.style.position = 'relative';
        pin.style.top = '0';
        pin.style.left = '';
        pin.style.width = '100%';
        setPinMode('before');
        setScrollState({ activeIdx: 0, transition: 0 });
        return;
      }

      if (rect.bottom <= viewport + 1) {
        pin.style.position = 'absolute';
        pin.style.top = `${scrollable}px`;
        pin.style.left = '0';
        pin.style.width = '100%';
        setPinMode('after');
        setScrollState({ activeIdx: cardCount - 1, transition: 0 });
      return;
      }

      pin.style.position = 'fixed';
      pin.style.top = '0';
      pin.style.left = '0';
      pin.style.width = '100%';
      setPinMode('fixed');
      setScrollState(getScrollState(scrolled, scrollable, cardCount));
    };

    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };

    const viewport = window.visualViewport;
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    viewport?.addEventListener('resize', onScroll);
    viewport?.addEventListener('scroll', onScroll);
    update();

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      viewport?.removeEventListener('resize', onScroll);
      viewport?.removeEventListener('scroll', onScroll);
    };
  }, [cardCount]);

  const { activeIdx, transition } = scrollState;

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || isMobile) return;

    const measure = () => {
      const card = stage.querySelector<HTMLElement>(
        '[data-card-state="active"], [data-card-state="entering"]',
      );
      stage.style.setProperty('--stage-height', `${stage.clientHeight}px`);
      if (!card) return;
      stage.style.setProperty(
        '--card-slide',
        `${Math.ceil(card.getBoundingClientRect().height)}px`,
      );
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    const card = stage.querySelector<HTMLElement>(
      '[data-card-state="active"], [data-card-state="entering"]',
    );
    if (card) observer.observe(card);
    window.addEventListener('resize', measure);
    window.visualViewport?.addEventListener('resize', measure);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
      window.visualViewport?.removeEventListener('resize', measure);
    };
  }, [isMobile, activeIdx, cardCount]);

  if (cardCount === 0) {
    if (isControlled || hasFetched) return null;

    return (
      <section
        ref={setSectionRef}
        id="featured-stories"
        className={`ux4g-container-fluid ${styles.section}`}
        aria-labelledby="featured-stories-heading"
        aria-busy={isLoading}
      >
        <div className={`ux4g-container-fluid ${styles.loadingContainer}`}>
          <FeaturedHeader />
          {isLoading ? (
            <p className={styles.loadingState} role="status" aria-live="polite">
              Fetching stories…
            </p>
          ) : null}
        </div>
      </section>
    );
  }

  return (
    <section
      ref={setSectionRef}
      id="featured-stories"
      className={`ux4g-container-fluid ${styles.section}`}
      aria-labelledby="featured-stories-heading"
      data-pin-mode={pinMode}
      data-compact={isCompact ? 'true' : 'false'}
    >
      <div ref={pinRef} className={styles.pinWrapper}>
        <div className={styles.pinInner}>
          <div className={`ux4g-container-fluid ${styles.container}`}>
            <FeaturedHeader />

            <div
              ref={stageRef}
              className={isMobile || isCompact ? styles.cardStack : styles.cardStage}
              aria-live="polite"
            >
              {resolvedStories.map((story, idx) => {
                if (isMobile || isCompact) {
                  return (
                    <FeaturedStoryCard
                      key={story.id}
                      story={story}
                      state="active"
                      priority={idx === 0}
                      isMobile={isMobile}
                    />
                  );
                }

                const state = getCardState(idx, activeIdx, transition, cardCount);
                const style =
                  state === 'next' && idx === activeIdx + 1
                    ? ({ '--card-enter': transition } as CSSProperties)
                    : undefined;

                return (
                  <FeaturedStoryCard
                    key={story.id}
                    story={story}
                    state={state}
                    style={style}
                    priority={idx === 0}
                    isMobile={isMobile}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
