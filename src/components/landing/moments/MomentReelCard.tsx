'use client';

import { useState } from 'react';
import Image from '@/components/ui/AppImage';
import Link from 'next/link';

import { publicAssetCssUrl } from '@/constants/constants';
import type { CommunityMoment } from '@/data/moments';
import { recordReelView } from '@/lib/api/reels';
import { rememberReelReturnScroll } from '@/lib/id-crypto/storyListFocus';

import { ReelInlinePlayer } from './ReelInlinePlayer';
import styles from './moments.module.css';

type MomentReelCardProps = {
  moment: CommunityMoment;
  href: string;
  variant?: 'default' | 'compact';
  /**
   * Inline play (landing carousel). When set and the reel has a video, the play
   * button plays it on the card instead of opening the detail page.
   */
  isPlaying?: boolean;
  onPlayingChange?: (playing: boolean) => void;
};

function PauseIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" width="30" height="30" aria-hidden="true">
      <rect x="6.5" y="5" width="3.5" height="14" rx="1" fill="white" />
      <rect x="14" y="5" width="3.5" height="14" rx="1" fill="white" />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" width="34" height="34" aria-hidden="true">
      <path
        d="M7 4.5L18.5 12 7 19.5V4.5z"
        stroke="white"
        strokeWidth="1.6"
        strokeLinejoin="round"
        fill="white"
        fillOpacity="0.18"
      />
    </svg>
  );
}

function HeartIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" width="13" height="13" aria-hidden="true">
      <path
        d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"
        stroke="white"
        strokeWidth="1.5"
      />
    </svg>
  );
}

function DurationIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" width="12" height="12" aria-hidden="true">
      <path
        d="M5 3l14 9-14 9V3z"
        stroke="white"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function MomentReelCard({
  moment,
  href,
  variant = 'default',
  isPlaying = false,
  onPlayingChange,
}: MomentReelCardProps) {
  const inlinePlay = Boolean(onPlayingChange && moment.videoSrc);
  /** Keep the player mounted after the first play so a paused video resumes. */
  const [started, setStarted] = useState(false);

  const togglePlay = () => {
    if (!isPlaying) setStarted(true);
    onPlayingChange?.(!isPlaying);
  };

  return (
    <div className={styles.cardBorderWrap}>
      <Link
        href={href}
        prefetch={false}
        onClick={(event) => rememberReelReturnScroll(event.currentTarget)}
        className={styles.cardDetailLink}
        aria-label={`${moment.title} by ${moment.author}`}
      >
        <article
          className={`${styles.reelCard} ${variant === 'compact' ? styles.reelCardCompact : ''}`}
        >
          <div
            className={styles.cardMedia}
            style={{ backgroundImage: publicAssetCssUrl(moment.imageSrc) }}
          >
            <Image
              src={moment.imageSrc}
              alt={moment.imageAlt}
              fill
              sizes="(max-width: 767px) 70vw, (max-width: 1199px) 30vw, 280px"
              className={styles.cardBg}
              draggable={false}
            />
          </div>
          <div className={styles.cardOverlay} aria-hidden="true" />

          <div className={styles.cardTop}>
            <span className={styles.tag}>{moment.tag}</span>
          </div>

          {inlinePlay ? null : (
            <div className={styles.cardCenter} aria-hidden="true">
              <div className={styles.playBtn}>
                <PlayIcon />
              </div>
            </div>
          )}

          <div className={styles.cardBottom}>
            <div className={styles.cardBottomLeft}>
              <h3 className={styles.cardTitle}>{moment.title}</h3>
              <p className={styles.cardAuthor}>
                {moment.author}, {moment.location}
              </p>
            </div>
            <div className={styles.cardMeta}>
              <span className={styles.metaItem}>
                <HeartIcon />
                {moment.likes}
              </span>
              <span className={styles.metaItem}>
                <DurationIcon />
                {moment.duration}
              </span>
            </div>
          </div>
        </article>
      </Link>

      {inlinePlay && started && moment.videoSrc ? (
        <ReelInlinePlayer
          src={moment.videoSrc}
          title={moment.title}
          playing={isPlaying}
          onStopped={() => onPlayingChange?.(false)}
          onStarted={() => {
            void recordReelView(moment.id).catch(() => {
              // a failed view count must not interrupt playback
            });
          }}
        />
      ) : null}

      {inlinePlay ? (
        // Outside the link: playing/pausing never opens the detail page.
        <button
          type="button"
          className={`${styles.playBtn} ${styles.playToggle}`}
          onClick={togglePlay}
          aria-label={isPlaying ? `Pause ${moment.title}` : `Play ${moment.title}`}
          aria-pressed={isPlaying}
        >
          {isPlaying ? <PauseIcon /> : <PlayIcon />}
        </button>
      ) : null}
    </div>
  );
}
