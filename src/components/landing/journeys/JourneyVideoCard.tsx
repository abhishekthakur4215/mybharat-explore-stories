import Image from '@/components/ui/AppImage';

import { HeartIcon } from '@/components/icons/StoryMetaIcons';
import type { JourneyItem } from '@/data/journeys';

import styles from './journeys.module.css';

type JourneyVideoCardProps = {
  story: JourneyItem;
};

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="white" width="22" height="22" aria-hidden="true">
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}

function DurationIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" width="13" height="13" aria-hidden="true">
      <polygon points="5 3 19 12 5 21 5 3" stroke="currentColor" strokeWidth="2.5" />
    </svg>
  );
}

export function JourneyVideoCard({ story }: JourneyVideoCardProps) {
  return (
    <article className={`ux4g-card ${styles.videoCard}`} aria-labelledby={`journey-${story.id}-title`}>
      <div className={styles.videoImageWrapper}>
        <Image
          src={story.imageSrc}
          alt={story.imageAlt}
          fill
          sizes="(max-width: 768px) 100vw, 50vw"
          className={styles.videoImage}
        />

        <div className={styles.videoPlayCenter} aria-hidden="true">
          <div className={styles.videoPlayCircle}>
            <PlayIcon />
          </div>
        </div>

        <div className={styles.videoTextOverlay}>
          <div className={styles.videoOverlayBottom}>
            <h3 id={`journey-${story.id}-title`} className={styles.videoTitle}>
              {story.title}
            </h3>
            <div className={styles.videoStats}>
              <span className={styles.videoStatItem}>
                <HeartIcon />
                {story.likes}
              </span>
              {story.duration ? (
                <span className={styles.videoStatItem}>
                  <DurationIcon />
                  {story.duration}
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
