'use client';

import Image from '@/components/ui/AppImage';
import Link from 'next/link';
import { useEffect, useState, type MouseEvent } from 'react';

import { CtaArrowIcon } from '@/components/icons/CtaArrowIcon';
import { YouTubePlayIcon } from '@/components/icons/YouTubePlayIcon';
import { getCdnAssetUrl } from '@/utils/cdn';
import { JOURNEYS_PODCASTS_HREF } from '@/data/journeys';
import { PODCASTS_CONTENT, type PodcastEpisode } from '@/data/podcasts';
import { useSectionInView } from '@/hooks/useSectionInView';
import { readAuthToken } from '@/lib/auth-token';
import { loadFeaturedPodcastStrip, PODCAST_STRIP_LIMIT } from '@/lib/api/landing-sections';
import { scrollToJourneysSection } from '@/lib/scroll-to-journeys';

import { PodcastCard, PodcastCardMeta, type CardPosition } from './PodcastCard';
import styles from './podcasts.module.css';

type PodcastsSectionProps = {
  /** When omitted, the section fetches the featured podcast strip when it nears the viewport. */
  episodes?: PodcastEpisode[];
  isLoading?: boolean;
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
  episodes: controlledEpisodes,
  isLoading: controlledLoading,
}: PodcastsSectionProps) {
  const isControlled = controlledEpisodes !== undefined;
  const { ref, hasBeenVisible } = useSectionInView({
    sectionId: 'podcasts-section',
    enabled: !isControlled,
  });
  const [loadedEpisodes, setLoadedEpisodes] = useState<PodcastEpisode[]>([]);
  const [lazyLoading, setLazyLoading] = useState(false);
  const [hasFetched, setHasFetched] = useState(isControlled);
  const episodes = isControlled ? controlledEpisodes : loadedEpisodes;
  const isLoading = isControlled ? Boolean(controlledLoading) : lazyLoading;
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    if (isControlled || !hasBeenVisible) return;
    let cancelled = false;
    setLazyLoading(true);
    void loadFeaturedPodcastStrip(readAuthToken() || undefined).then(
      (nextEpisodes) => {
        if (cancelled) return;
        setLoadedEpisodes(nextEpisodes.slice(0, PODCAST_STRIP_LIMIT));
        setLazyLoading(false);
        setHasFetched(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [hasBeenVisible, isControlled]);

  useEffect(() => {
    if (!isControlled) return;
    setActiveIdx(0);
  }, [controlledEpisodes, isControlled]);

  const count = episodes.length;

  if (!count && !isLoading) {
    if (isControlled || hasFetched) return null;
  }

  const mobileEpisodes = episodes.slice(0, MOBILE_VISIBLE_COUNT);

  const goNext = () => {
    setActiveIdx((prev) => wrapIndex(prev + 1, count));
  };

  const goPrev = () => {
    setActiveIdx((prev) => wrapIndex(prev - 1, count));
  };

  const openJourneysPodcasts = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    scrollToJourneysSection('podcasts');
  };

  const viewAllLink = (
    <a
      href={JOURNEYS_PODCASTS_HREF}
      onClick={openJourneysPodcasts}
      className={`ux4g-btn ux4g-btn-primary ux4g-btn-md ${styles.viewAllBtn}`}
    >
      {PODCASTS_CONTENT.viewAllLabel}
      <CtaArrowIcon size={24} onPrimary />
    </a>
  );

  return (
    <section
      ref={ref}
      className={`ux4g-container-fluid ${styles.section}`}
      id="podcasts-section"
      aria-labelledby="podcasts-heading"
      aria-busy={isLoading}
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
                  src={getCdnAssetUrl('podcasts/micicon.svg')}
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

        {isLoading ? (
          <p className={styles.loadingState} role="status" aria-live="polite">
            Fetching podcasts…
          </p>
        ) : (
          <>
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
                    prefetch={false}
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
                      {podcast.episode?.trim() ? (
                        <span className={styles.mobileEpBadge}>
                          {podcast.episode}
                        </span>
                      ) : null}
                      <span className={styles.mobilePlay} aria-hidden="true">
                        <YouTubePlayIcon width={56} height={39} />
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
                        <PodcastCardMeta podcast={podcast} />
                      </div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className={styles.mobileViewAll}>{viewAllLink}</div>
        </div>
          </>
        )}
      </div>
    </section>
  );
}
