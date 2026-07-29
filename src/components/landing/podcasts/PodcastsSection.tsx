'use client';

import Image from '@/components/ui/AppImage';
import Link from 'next/link';
import { useEffect, useState, type MouseEvent } from 'react';

import { ArrowUpRightIcon } from '@/components/icons/StoryMetaIcons';
import { withAppBasePath } from '@/constants/constants';
import { JOURNEYS_PODCASTS_HREF } from '@/data/journeys';
import { PODCASTS_CONTENT, type PodcastEpisode } from '@/data/podcasts';
import {
  fetchPodcastEpisodesInBrowser,
  isStaticPodcastFallback,
} from '@/lib/api/podcasts-browser';

import { PodcastCard, type CardPosition } from './PodcastCard';
import styles from './podcasts.module.css';

type PodcastsSectionProps = {
  episodes: PodcastEpisode[];
};

const MOBILE_VISIBLE_COUNT = 2;

function wrapIndex(index: number, count: number) {
  if (count <= 0) return 0;
  return ((index % count) + count) % count;
}

function getCircularDistance(index: number, activeIdx: number, count: number) {
  let distance = index - activeIdx;

  if (distance > count / 2) {
    distance -= count;
  } else if (distance < -count / 2) {
    distance += count;
  }

  return distance;
}

function getCardPosition(distance: number): CardPosition {
  if (distance === 0) return 'active';
  if (distance === -1) return 'prev';
  if (distance === 1) return 'next';
  return 'hidden';
}

export function PodcastsSection({
  episodes: initialEpisodes,
}: PodcastsSectionProps) {
  const [episodes, setEpisodes] = useState(initialEpisodes);
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    setEpisodes(initialEpisodes);
    setActiveIdx(0);
  }, [initialEpisodes]);

  /**
   * Beta Docker often cannot egress to WordPress (SSR → static cards), while the
   * browser can (CORS *). Refetch live listing when SSR handed us the fallback.
   * Requires CSP script-src (hydration) + connect-src for wp-podcasts host.
   */
  useEffect(() => {
    if (!isStaticPodcastFallback(initialEpisodes)) return;

    let cancelled = false;
    void (async () => {
      try {
        const live = await fetchPodcastEpisodesInBrowser();
        if (!cancelled && live.length > 0) {
          setEpisodes(live);
          setActiveIdx(0);
        }
      } catch (error) {
        console.warn(
          '[podcasts] Browser AJAX listing failed:',
          error instanceof Error ? error.message : error,
        );
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [initialEpisodes]);

  const count = episodes.length;

  if (!count) return null;

  const mobileEpisodes = episodes.slice(0, MOBILE_VISIBLE_COUNT);

  const goNext = () => {
    setActiveIdx((prev) => wrapIndex(prev + 1, count));
  };

  const goPrev = () => {
    setActiveIdx((prev) => wrapIndex(prev - 1, count));
  };

  const openJourneysPodcasts = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    window.history.pushState(null, '', JOURNEYS_PODCASTS_HREF);
    window.dispatchEvent(
      new CustomEvent('journeys:set-tab', { detail: 'podcasts' }),
    );
    document
      .getElementById('journeys-section')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const viewAllLink = (
    <a
      href={JOURNEYS_PODCASTS_HREF}
      onClick={openJourneysPodcasts}
      className={`ux4g-btn ux4g-btn-primary ux4g-btn-md ${styles.viewAllBtn}`}
    >
      {PODCASTS_CONTENT.viewAllLabel}
      <ArrowUpRightIcon />
    </a>
  );

  return (
    <section
      className={`ux4g-container-fluid ${styles.section}`}
      id="podcasts-section"
      aria-labelledby="podcasts-heading"
    >
      <div className={styles.mandalaDecor} aria-hidden="true" />

      <div className={`ux4g-container-fluid ${styles.container}`}>
        <header className={styles.sectionHeader}>
          <div className={styles.headerLeft}>
            <h2
              id="podcasts-heading"
              className={`ux4g-text ux4g-fs-40 ux4g-fw-semibold ux4g-lh-52 ${styles.sectionTitle}`}
            >
              {PODCASTS_CONTENT.titlePrefix}{' '}
              <span className="ux4g-text-primary">
                {PODCASTS_CONTENT.titleHighlight}
              </span>
              <span className={styles.micIcon} aria-hidden="true">
                <img
                  src={withAppBasePath('/images/podcasts/micicon.svg')}
                  alt=""
                  width={21}
                  height={36}
                />
              </span>
            </h2>
            <p
              className={`ux4g-text ux4g-fs-16 ux4g-fw-regular ux4g-lh-24 ${styles.sectionSubtitle}`}
            >
              {PODCASTS_CONTENT.subtitle}
            </p>
          </div>

          <div className={styles.headerViewAll}>{viewAllLink}</div>
        </header>

        <div
          className={styles.carouselWrapper}
          role="region"
          aria-label="Podcast episodes carousel"
          aria-roledescription="carousel"
        >
          <div className={styles.carouselTrack}>
            {episodes.map((podcast, index) => {
              const distance = getCircularDistance(index, activeIdx, count);
              const position = getCardPosition(distance);

              return (
                <PodcastCard
                  key={podcast.id}
                  podcast={podcast}
                  position={position}
                  onSelect={() => setActiveIdx(index)}
                />
              );
            })}
          </div>

          <div className={styles.navRow} aria-label="Carousel navigation">
            <button
              type="button"
              className={styles.navBtn}
              onClick={goPrev}
              aria-label="Previous podcast"
            >
              ←
            </button>

            <div
              className={styles.dotsRow}
              role="tablist"
              aria-label="Podcast slides"
            >
              {episodes.map((podcast, index) => (
                <button
                  key={podcast.id}
                  type="button"
                  role="tab"
                  className={`${styles.navDot} ${index === activeIdx ? styles.navDotActive : ''}`}
                  onClick={() => setActiveIdx(index)}
                  aria-selected={index === activeIdx}
                  aria-label={`Go to episode ${index + 1}`}
                />
              ))}
            </div>

            <button
              type="button"
              className={styles.navBtn}
              onClick={goNext}
              aria-label="Next podcast"
            >
              →
            </button>
          </div>
        </div>

        <div className={styles.mobileStack}>
          <ul className={styles.mobileList}>
            {mobileEpisodes.map((podcast) => {
              const href = podcast.href ?? `/podcasts/${podcast.id}`;
              return (
                <li key={podcast.id} className={styles.mobileItem}>
                  <Link
                    href={href}
                    className={styles.mobileCard}
                    aria-label={`Open ${podcast.title} episode`}
                  >
                    <div className={styles.mobileImageWrap}>
                      <Image
                        src={podcast.imageSrc}
                        alt={podcast.imageAlt}
                        fill
                        sizes="343px"
                        className={styles.mobileImage}
                      />
                      <div className={styles.mobileOverlay} aria-hidden="true" />
                      <span className={styles.mobileEpBadge}>
                        {podcast.episode}
                      </span>
                      <span className={styles.mobilePlay} aria-hidden="true">
                        <svg
                          viewBox="0 0 24 24"
                          fill="currentColor"
                          width="28"
                          height="28"
                        >
                          <path d="M8 5v14l11-7z" />
                        </svg>
                      </span>
                      <div className={styles.mobileCardBody}>
                        <h3 className={styles.mobileCardTitle}>
                          {podcast.title}
                        </h3>
                        {podcast.description ? (
                          <p className={styles.mobileCardDesc}>
                            {podcast.description}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className={styles.mobileViewAll}>{viewAllLink}</div>
        </div>
      </div>
    </section>
  );
}
