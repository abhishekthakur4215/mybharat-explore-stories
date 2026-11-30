'use client';

import { useEffect, useState, type MouseEvent } from 'react';

import { CtaArrowIcon } from '@/components/icons/CtaArrowIcon';
import { JOURNEYS_REELS_HREF } from '@/data/journeys';
import {
  MOMENTS_CONTENT,
  type CommunityMoment,
} from '@/data/moments';
import { useSectionInView } from '@/hooks/useSectionInView';
import { readAuthToken } from '@/lib/auth-token';
import {
  loadMomentsStrip,
  MOMENTS_STRIP_LIMIT,
} from '@/lib/api/landing-sections';

import { MomentsCarousel } from './MomentsCarousel';
import styles from './moments.module.css';

type MomentsSectionProps = {
  /** When omitted, the section fetches the Moments strip when it nears the viewport. */
  moments?: CommunityMoment[];
  isLoading?: boolean;
};

export function MomentsSection({
  moments: controlledMoments,
  isLoading: controlledLoading,
}: MomentsSectionProps = {}) {
  const isControlled = controlledMoments !== undefined;
  const { ref, hasBeenVisible } = useSectionInView({
    sectionId: 'moments-section',
    enabled: !isControlled,
  });
  const [loadedMoments, setLoadedMoments] = useState<CommunityMoment[]>([]);
  const [lazyLoading, setLazyLoading] = useState(false);
  const [hasFetched, setHasFetched] = useState(isControlled);
  const moments = isControlled ? controlledMoments : loadedMoments;
  const isLoading = isControlled ? Boolean(controlledLoading) : lazyLoading;

  useEffect(() => {
    if (isControlled || !hasBeenVisible) return;
    let cancelled = false;
    setLazyLoading(true);
    void loadMomentsStrip(MOMENTS_STRIP_LIMIT, {
      token: readAuthToken() || undefined,
    }).then((nextMoments) => {
      if (cancelled) return;
      setLoadedMoments(nextMoments);
      setLazyLoading(false);
      setHasFetched(true);
    });
    return () => {
      cancelled = true;
    };
  }, [hasBeenVisible, isControlled]);

  const openJourneysReels = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    window.history.pushState(null, '', JOURNEYS_REELS_HREF);
    window.dispatchEvent(
      new CustomEvent('journeys:set-tab', { detail: 'reels' }),
    );
    document
      .getElementById('journeys-section')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const viewAllLink = (
    <a
      href={JOURNEYS_REELS_HREF}
      onClick={openJourneysReels}
      className={`ux4g-btn ux4g-btn-primary ux4g-btn-md ${styles.viewAllBtn}`}
    >
      {MOMENTS_CONTENT.viewAllLabel}
      <CtaArrowIcon size={24} onPrimary />
    </a>
  );

  return (
    <section
      ref={ref}
      className={styles.section}
      id="moments-section"
      aria-labelledby="moments-heading"
      aria-busy={isLoading}
    >
      <div className={styles.mandalaDecor} aria-hidden="true" />

      <div className={styles.container}>
        <header className={styles.sectionHeader}>
          <div className={styles.headerLeft}>
            <h2
              id="moments-heading"
              className={`ux4g-text ux4g-fs-40 ux4g-fw-semibold ux4g-lh-52 ${styles.sectionTitle}`}
            >
              {MOMENTS_CONTENT.titlePrefix}{' '}
              <span className="ux4g-text-primary">
                {MOMENTS_CONTENT.titleHighlight}
              </span>{' '}
              {MOMENTS_CONTENT.titleSuffix}
            </h2>
            <p
              className={`ux4g-text ux4g-fs-16 ux4g-fw-regular ux4g-lh-24 ${styles.sectionSubtitle}`}
            >
              {MOMENTS_CONTENT.subtitle}
            </p>
          </div>

          <div className={styles.headerViewAll}>{viewAllLink}</div>
        </header>

        {isLoading && !hasFetched ? (
          <p className={styles.sectionSubtitle} role="status" aria-live="polite">
            Fetching moments…
          </p>
        ) : moments.length > 0 ? (
          <MomentsCarousel
            // Remount (fresh position) when the reel list changes.
            key={moments.map((moment) => moment.id).join('|')}
            moments={moments}
            visibleCount={4}
          />
        ) : hasFetched ? (
          <p className={styles.sectionSubtitle}>No moments to show yet.</p>
        ) : null}

        <div className={styles.mobileViewAll}>{viewAllLink}</div>
      </div>
    </section>
  );
}
