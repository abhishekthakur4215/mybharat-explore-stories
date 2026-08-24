import Link from 'next/link';
import Image from '@/components/ui/AppImage';

import { CalendarIcon, HeartIcon } from '@/components/icons/StoryMetaIcons';
import type { JourneyItem } from '@/data/journeys';

import styles from './journeys.module.css';

type JourneyPodcastCardProps = {
  story: JourneyItem;
  href?: string;
};

function EyeIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" width="14" height="14" aria-hidden="true">
      <path
        d="M1 8s3-5.5 7-5.5 7 5.5 7 5.5-3 5.5-7 5.5-7-5.5-7-5.5z"
        stroke="currentColor"
        strokeWidth="1.3"
      />
      <circle cx="8" cy="8" r="2.5" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}

function PlaySmallIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" width="14" height="14" aria-hidden="true">
      <polygon points="5 3 19 12 5 21 5 3" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

export function JourneyPodcastCard({ story, href }: JourneyPodcastCardProps) {
  const detailHref = href ?? story.href;
  const tags = story.tags?.length
    ? story.tags
    : story.tag?.trim()
      ? [story.tag.trim()]
      : [];

  const card = (
    <article
      className={`ux4g-card ${styles.podcastCard}`}
      aria-labelledby={`journey-${story.id}-title`}
    >
      <div className={styles.podcastCoverWrapper}>
        <Image
          src={story.imageSrc}
          alt={story.imageAlt}
          fill
          sizes="220px"
          className={styles.podcastCover}
        />
      </div>

      <div className={styles.podcastInfo}>
        {tags.length > 0 ? (
          <div className={styles.podcastTags}>
            {tags.map((tag) => (
              <span key={tag} className={styles.podcastTag}>
                {tag}
              </span>
            ))}
          </div>
        ) : null}

        <h3 id={`journey-${story.id}-title`} className={styles.podcastTitle}>
          {story.title}
        </h3>

        {story.description ? (
          <p className={styles.podcastDesc}>{story.description}</p>
        ) : null}

        <div className={styles.podcastFooter}>
          <span className={styles.podcastAuthor}>{story.author}</span>
          {story.date?.trim() ? (
            <span className={styles.podcastMetaItem}>
              <CalendarIcon />
              {story.date}
            </span>
          ) : null}
          {story.duration ? (
            <span className={styles.podcastMetaItem}>
              <PlaySmallIcon />
              {story.duration}
            </span>
          ) : null}
          {story.views ? (
            <span className={styles.podcastMetaItem}>
              <EyeIcon />
              {story.views}
            </span>
          ) : null}
          {story.likes ? (
            <span className={styles.podcastMetaItem}>
              <HeartIcon />
              {story.likes}
            </span>
          ) : null}
        </div>
      </div>
    </article>
  );

  if (detailHref) {
    return (
      <Link href={detailHref} prefetch={false} className={styles.podcastCardLink}>
        {card}
      </Link>
    );
  }

  return <div className={styles.podcastCardLink}>{card}</div>;
}