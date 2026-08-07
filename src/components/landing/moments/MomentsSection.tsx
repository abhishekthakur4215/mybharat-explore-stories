'use client';

import { type MouseEvent } from 'react';

import { CtaArrowIcon } from '@/components/icons/CtaArrowIcon';
import { JOURNEYS_REELS_HREF } from '@/data/journeys';
import { COMMUNITY_MOMENTS, MOMENTS_CONTENT } from '@/data/moments';

import { MomentsCarousel } from './MomentsCarousel';
import styles from './moments.module.css';

export function MomentsSection() {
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
      className={styles.section}
      id="moments-section"
      aria-labelledby="moments-heading"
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

        <MomentsCarousel moments={COMMUNITY_MOMENTS} visibleCount={4} />

        <div className={styles.mobileViewAll}>{viewAllLink}</div>
      </div>
    </section>
  );
}
