'use client';

import Image from '@/components/ui/AppImage';
import Link from 'next/link';

import { CalendarIcon } from '@/components/icons/StoryMetaIcons';
import {
  listFocusElementIdFromHref,
  rememberStoryListFocus,
} from '@/lib/id-crypto/storyListFocus';
import type { BlogStoryCard } from '@/types/blog';

import styles from './journeys.module.css';

type JourneyWrittenCardProps = {
  story: BlogStoryCard;
};

export function JourneyWrittenCard({ story }: JourneyWrittenCardProps) {
  const focusElementId = listFocusElementIdFromHref(story.href);

  return (
    <Link
      href={story.href}
      prefetch={false}
      className={styles.writtenCardLink}
      aria-labelledby={`journey-${story.id}-title`}
      onClick={() => rememberStoryListFocus(story.href, story.id)}
    >
      <article
        id={focusElementId ?? undefined}
        className={`ux4g-card ${styles.writtenCard}`}
      >
        <div className={styles.writtenImageWrapper}>
          <Image
            src={story.imageSrc}
            alt={story.imageAlt}
            fill
            sizes="(max-width: 768px) 100vw, 50vw"
            className={styles.writtenImage}
          />
        </div>

        <div className={styles.writtenBody}>
          <span className={styles.writtenTag}>{story.tag}</span>

          <div className={styles.writtenContent}>
            <div className={styles.writtenTextBlock}>
              <h3
                id={`journey-${story.id}-title`}
                className={styles.writtenTitle}
                title={story.title}
              >
                {story.title}
              </h3>

              {story.description ? (
                <p className={styles.writtenDesc}>{story.description}</p>
              ) : null}
            </div>

            <div className={styles.writtenMeta}>
              <span className={styles.writtenAuthor}>
                {story.author}
                {story.authorState ? `, ${story.authorState}` : ''}
              </span>
              <span className={styles.metaDivider} aria-hidden="true" />
              <span className={styles.writtenMetaItem}>
                <CalendarIcon />
                {story.date}
              </span>
            </div>
          </div>
        </div>
      </article>
    </Link>
  );
}
