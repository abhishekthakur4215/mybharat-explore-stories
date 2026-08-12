'use client';

import Image from '@/components/ui/AppImage';
import Link from 'next/link';

import {
  listFocusElementIdFromHref,
  rememberStoryListFocus,
} from '@/lib/id-crypto/storyListFocus';
import type { ChangeStorySideCard } from '@/types/blog';

import { ChangeStoryMeta } from './ChangeStoryMeta';
import styles from './stories-creating-change.module.css';

type ChangeStorySmallCardProps = {
  story: ChangeStorySideCard;
};

const VARIANT_CLASS = {
  lavender: styles.sideCardLavender,
  blue: styles.sideCardBlue,
} as const;

export function ChangeStorySmallCard({ story }: ChangeStorySmallCardProps) {
  const focusElementId = listFocusElementIdFromHref(story.href);

  return (
    <Link
      href={story.href}
      prefetch={false}
      className={styles.cardDetailLink}
      aria-labelledby={`change-story-${story.id}-title`}
      onClick={() => rememberStoryListFocus(story.href, story.id)}
    >
      <article
        id={focusElementId ?? undefined}
        className={`ux4g-card ${styles.sideCard} ${VARIANT_CLASS[story.variant]}`}
      >
        <div className={styles.sideImageWrapper}>
          <Image
            src={story.imageSrc}
            alt={story.imageAlt}
            fill
            sizes="(max-width: 540px) 100vw, 310px"
            className={styles.cardImage}
          />
        </div>

        <div className={styles.sideContent}>
          <span className={`ux4g-tag ux4g-tag-neutral ${styles.tag}`}>
            {story.tag}
          </span>

          <h3
            id={`change-story-${story.id}-title`}
            className={styles.sideTitle}
            title={story.title}
          >
            {story.title}
          </h3>

          {story.description ? (
            <p className={styles.sideDescription}>{story.description}</p>
          ) : null}

          <ChangeStoryMeta
            author={story.author}
            location={story.location}
            date={story.date}
          />
        </div>
      </article>
    </Link>
  );
}
