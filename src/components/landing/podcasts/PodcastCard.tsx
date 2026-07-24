import Image from '@/components/ui/AppImage';
import Link from 'next/link';

import { HeartIcon } from '@/components/icons/StoryMetaIcons';
import type { PodcastEpisode } from '@/data/podcasts';

import styles from './podcasts.module.css';

export type CardPosition = 'prev' | 'active' | 'next' | 'hidden';

type PodcastCardProps = {
  podcast: PodcastEpisode;
  position: CardPosition;
  onSelect: () => void;
};

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" width="28" height="28" aria-hidden="true">
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}

function DurationIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" width="14" height="14" aria-hidden="true">
      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 14.5v-9l6 4.5-6 4.5z" />
    </svg>
  );
}

const positionClassMap = {
  prev: styles.cardPrev,
  active: styles.cardActive,
  next: styles.cardNext,
  hidden: styles.cardHidden,
} as const;

function CardInner({ podcast, isActive }: { podcast: PodcastEpisode; isActive: boolean }) {
  return (
    <div className={styles.cardImageWrapper}>
      <Image
        src={podcast.imageSrc}
        alt={podcast.imageAlt}
        fill
        sizes={isActive ? '790px' : '410px'}
        className={styles.cardImage}
      />
      <div className={styles.cardOverlay} aria-hidden="true" />

      <div className={styles.cardTopRow}>
        <span className={styles.epBadge}>{podcast.episode}</span>
        <h3 className={styles.cardTitle}>{podcast.title}</h3>
      </div>

      <span
        className={`${styles.playBtn} ${isActive ? styles.playBtnVisible : ''}`}
        aria-hidden={!isActive}
      >
        <PlayIcon />
      </span>

      <div className={styles.cardBottomInfo}>
        <p className={styles.cardDescription}>{podcast.description}</p>
        <div className={styles.cardMeta}>
          {podcast.likes ? (
            <span className={styles.metaItem}>
              <HeartIcon />
              {podcast.likes}
            </span>
          ) : null}
          {podcast.duration ? (
            <span className={styles.metaItem}>
              <DurationIcon />
              {podcast.duration}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function PodcastCard({
  podcast,
  position,
  onSelect,
}: PodcastCardProps) {
  const isActive = position === 'active';
  const isVisible = position !== 'hidden';
  const detailHref =
    podcast.href ?? `/success-stories/podcasts/${podcast.id}`;

  return (
    <article
      className={`${styles.podcastCard} ${positionClassMap[position]}`}
      aria-label={`${podcast.episode}: ${podcast.title}`}
      aria-current={isActive ? 'true' : undefined}
      aria-hidden={!isVisible}
      onClick={isActive ? undefined : isVisible ? onSelect : undefined}
      onKeyDown={(event) => {
        if (isVisible && !isActive && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          onSelect();
        }
      }}
      role={isVisible && !isActive ? 'button' : undefined}
      tabIndex={isVisible && !isActive ? 0 : -1}
    >
      {isActive ? (
        <Link
          href={detailHref}
          className={styles.cardDetailLink}
          aria-label={`Open ${podcast.title} episode`}
        >
          <CardInner podcast={podcast} isActive={isActive} />
        </Link>
      ) : (
        <CardInner podcast={podcast} isActive={isActive} />
      )}
    </article>
  );
}
