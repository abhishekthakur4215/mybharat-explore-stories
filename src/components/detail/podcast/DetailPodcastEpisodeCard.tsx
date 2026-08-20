import Image from '@/components/ui/AppImage';
import Link from 'next/link';

import { CalendarIcon } from '@/components/icons/StoryMetaIcons';
import { UnlikeIcon } from '@/components/icons/CommonDetailIcons';
import type { JourneyItem } from '@/data/journeys';

import styles from './detail-podcast.module.css';

type DetailPodcastEpisodeCardProps = {
  story: JourneyItem;
  href: string;
};

function PlaySmallIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" width="16" height="16" aria-hidden="true">
      <polygon points="5 3 19 12 5 21 5 3" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

function EyeIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" width="16" height="16" aria-hidden="true">
      <path
        d="M1 8s3-5.5 7-5.5 7 5.5 7 5.5-3 5.5-7 5.5-7-5.5-7-5.5z"
        stroke="currentColor"
        strokeWidth="1.3"
      />
      <circle cx="8" cy="8" r="2.5" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}

export function DetailPodcastEpisodeCard({ story, href }: DetailPodcastEpisodeCardProps) {
  return (
    <Link href={href} className={`ux4g-card ${styles.episodeCard}`}>
      <div className={styles.episodeCover}>
        <Image
          src={story.imageSrc}
          alt={story.imageAlt}
          fill
          sizes="350px"
          className={styles.episodeCoverImage}
        />
      </div>

      <div className={`ux4g-card-body ${styles.episodeInfo}`}>
        <div className={styles.episodeTop}>
          {story.tags?.length ? (
            <div className={styles.episodeTags}>
              {story.tags.map((tag) => (
                <span
                  key={tag}
                  className={`ux4g-tag-outline-neutral ux4g-bg-neutral-elevated ${styles.episodeTag}`}
                >
                  {tag}
                </span>
              ))}
            </div>
          ) : null}

          <h3
            className={`ux4g-card-title ux4g-text ux4g-fs-40 ux4g-fw-semibold ux4g-lh-52 ${styles.episodeTitle}`}
          >
            {story.title}
          </h3>

          {story.description ? (
            <p
              className={`ux4g-text ux4g-fs-16 ux4g-fw-regular ux4g-lh-24 ${styles.episodeDesc}`}
            >
              {story.description}
            </p>
          ) : null}
        </div>

        <div className={styles.episodeMeta}>
          <span className={styles.episodeMetaAuthor}>{story.author}</span>
          {story.date?.trim() ? (
            <>
              <span className={styles.episodeMetaDivider} aria-hidden="true" />
              <span className={styles.episodeMetaItem}>
                <CalendarIcon />
                {story.date}
              </span>
            </>
          ) : null}
          {story.duration ? (
            <>
              <span className={styles.episodeMetaDivider} aria-hidden="true" />
              <span className={styles.episodeMetaItem}>
                <PlaySmallIcon />
                {story.duration}
              </span>
            </>
          ) : null}
          {story.views ? (
            <>
              <span className={styles.episodeMetaDivider} aria-hidden="true" />
              <span className={styles.episodeMetaItem}>
                <EyeIcon />
                {story.views}
              </span>
            </>
          ) : null}
          <span className={styles.episodeMetaDivider} aria-hidden="true" />
          <span className={styles.episodeMetaItem}>
            <UnlikeIcon size={16} />
            {story.likes}
          </span>
        </div>
      </div>
    </Link>
  );
}
