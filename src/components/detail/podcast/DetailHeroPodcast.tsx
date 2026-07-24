'use client';

import { useState } from 'react';
import Image from '@/components/ui/AppImage';

import type { DetailPageContent } from '@/types/detail';

import styles from '../shared/detail.module.css';

type DetailHeroPodcastProps = {
  content: DetailPageContent;
};

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" width="28" height="28" aria-hidden="true">
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" width="28" height="28" aria-hidden="true">
      <path d="M6 5h4v14H6V5zm8 0h4v14h-4V5z" />
    </svg>
  );
}

export function DetailHeroPodcast({ content }: DetailHeroPodcastProps) {
  const [playing, setPlaying] = useState(false);

  return (
    <div className={styles.heroPodcast}>
      <Image
        src={content.imageSrc}
        alt={content.imageAlt}
        fill
        priority
        sizes="(max-width: 1280px) 100vw, 1280px"
        className={styles.heroPodcastImage}
      />
      <div className={styles.heroPodcastOverlay} aria-hidden="true" />

      <div className={styles.heroPodcastTop}>
        {content.episode ? (
          <span className={styles.epBadge}>{content.episode}</span>
        ) : (
          <span />
        )}
        <h2 className={styles.heroPodcastTitle}>{content.title}</h2>
      </div>

      <button
        type="button"
        className={styles.playBtn}
        aria-label={playing ? `Pause ${content.title}` : `Play ${content.title}`}
        aria-pressed={playing}
        onClick={() => setPlaying((prev) => !prev)}
      >
        {playing ? <PauseIcon /> : <PlayIcon />}
      </button>

      <div className={styles.heroPodcastBottom}>
        <p className={styles.heroPodcastDesc}>{content.description}</p>
      </div>
    </div>
  );
}
