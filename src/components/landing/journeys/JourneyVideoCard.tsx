import Link from 'next/link';

import Image from '@/components/ui/AppImage';

import { HeartIcon } from '@/components/icons/StoryMetaIcons';
import type { JourneyItem } from '@/data/journeys';
import { getVideoDetailRoute } from '@/lib/video-detail';

import styles from './journeys.module.css';

type JourneyVideoCardProps = {
  story: JourneyItem;
};

const VIDEO_PLAY_ICON_SRC =
  'https://cdn-beta.mybharats.in/mybharat/assets/img/yuva_landing/play-circle.png';

export function getVideoCardAriaLabel(story: JourneyItem): string {
  const title = story.title.trim();
  const detail = story.imageAlt?.trim() || story.location?.trim();
  if (title && detail && detail.toLowerCase() !== title.toLowerCase()) {
    return `${title} — ${detail}`;
  }
  return title || detail || 'Video story';
}

function DurationIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" width="13" height="13" aria-hidden="true">
      <polygon points="5 3 19 12 5 21 5 3" stroke="currentColor" strokeWidth="2.5" />
    </svg>
  );
}

export function JourneyVideoCard({ story }: JourneyVideoCardProps) {
  const href = story.href ?? getVideoDetailRoute(story.id);

  return (
    <Link
      href={href}
      prefetch={false}
      className={styles.videoCardLink}
      aria-label={getVideoCardAriaLabel(story)}
    >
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
            <Image
              src={VIDEO_PLAY_ICON_SRC}
              alt=""
              width={52}
              height={52}
              className={styles.videoPlayIcon}
            />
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
    </Link>
  );
}
