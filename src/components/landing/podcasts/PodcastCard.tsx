import Image from '@/components/ui/AppImage';
import Link from 'next/link';

import { HeartIcon } from '@/components/icons/StoryMetaIcons';
import { YouTubePlayIcon } from '@/components/icons/YouTubePlayIcon';
import type { PodcastEpisode } from '@/data/podcasts';

import styles from './podcasts.module.css';

export type CardPosition = 'prev' | 'active' | 'next' | 'hidden';

type PodcastCardProps = {
  podcast: PodcastEpisode;
  position: CardPosition;
  onSelect: () => void;
};

function DurationIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      width="20"
      height="20"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9.25" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M10.25 8.5v7l5.75-3.5-5.75-3.5Z"
        fill="currentColor"
      />
    </svg>
  );
}

function ViewsIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      width="20"
      height="20"
      aria-hidden="true"
    >
      <path
        d="M2.25 12s3.75-6.75 9.75-6.75S21.75 12 21.75 12s-3.75 6.75-9.75 6.75S2.25 12 2.25 12Z"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <circle cx="12" cy="12" r="2.75" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function formatCardDurationLabel(duration: string): string {
  const trimmed = duration.trim();
  if (!trimmed) return '';

  const minutesMatch = trimmed.match(/^(\d+)\s*m(?:\s|$|i)/i);
  if (minutesMatch) return `${minutesMatch[1]} Mins`;

  if (/\bmins?\b/i.test(trimmed)) {
    return trimmed.replace(/\bmin\b/i, 'Mins');
  }

  return trimmed.replace(/\s*watch\s*$/i, ' Mins').trim();
}

function CardMeta({ podcast }: { podcast: PodcastEpisode }) {
  const likesLabel = podcast.likes?.trim() ?? '';
  const durationLabel = podcast.duration
    ? formatCardDurationLabel(podcast.duration)
    : '';
  const viewsLabel = podcast.views?.trim() ?? '';

  if (!likesLabel && !durationLabel && !viewsLabel) return null;

  return (
    <div className={styles.cardMeta}>
      {likesLabel ? (
        <span className={styles.metaItem}>
          <HeartIcon />
          {likesLabel}
        </span>
      ) : null}
      {durationLabel ? (
        <span className={styles.metaItem}>
          <DurationIcon />
          {durationLabel}
        </span>
      ) : viewsLabel ? (
        <span className={styles.metaItem}>
          <ViewsIcon />
          {viewsLabel}
        </span>
      ) : null}
    </div>
  );
}

export function PodcastCardMeta({ podcast }: { podcast: PodcastEpisode }) {
  return <CardMeta podcast={podcast} />;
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
        {podcast.episode?.trim() ? (
          <span className={styles.epBadge}>{podcast.episode}</span>
        ) : null}
        <h3 className={styles.cardTitle}>{podcast.title}</h3>
      </div>

      <span
        className={`${styles.playBtn} ${isActive ? styles.playBtnVisible : ''}`}
        aria-hidden={!isActive}
      >
        <YouTubePlayIcon />
      </span>

      <div className={styles.cardBottomInfo}>
        <p className={styles.cardDescription}>{podcast.description}</p>
        <CardMeta podcast={podcast} />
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
    podcast.href ?? `/podcasts/${podcast.id}`;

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
          prefetch={false}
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
