'use client';

import Image from '@/components/ui/AppImage';
import Link from 'next/link';
import { useEffect, useState } from 'react';

import {
  CalendarIcon,
} from '@/components/icons/StoryMetaIcons';
import { CtaArrowIcon } from '@/components/icons/CtaArrowIcon';
import { BLOG_FALLBACK_IMAGE } from '@/lib/api/blogs';
import {
  listFocusElementIdFromHref,
  rememberStoryListFocus,
} from '@/lib/id-crypto/storyListFocus';
import type { BlogStoryCard } from '@/types/blog';

import styles from './featured-stories.module.css';

type CardState = 'prev' | 'active' | 'next' | 'entering' | 'queued';

type FeaturedStoryCardProps = {
  story: BlogStoryCard;
  state: CardState;
  style?: React.CSSProperties;
  priority?: boolean;
  isMobile?: boolean;
};

const STATE_CLASS: Record<CardState, string> = {
  prev: styles.cardPrev,
  active: styles.cardActive,
  next: styles.cardNext,
  entering: styles.cardEntering,
  queued: styles.cardQueued,
};

function FeaturedStoryImage({
  src,
  alt,
  priority,
}: {
  src: string;
  alt: string;
  priority?: boolean;
}) {
  const [currentSrc, setCurrentSrc] = useState(src || BLOG_FALLBACK_IMAGE);

  useEffect(() => {
    setCurrentSrc(src || BLOG_FALLBACK_IMAGE);
  }, [src]);

  return (
    <Image
      src={currentSrc}
      alt={alt}
      fill
      sizes="(max-width: 1024px) 100vw, 450px"
      priority={priority}
      onError={() => {
        if (currentSrc !== BLOG_FALLBACK_IMAGE) {
          setCurrentSrc(BLOG_FALLBACK_IMAGE);
        }
      }}
    />
  );
}

export function FeaturedStoryCard({
  story,
  state,
  style,
  priority = false,
  isMobile = false,
}: FeaturedStoryCardProps) {
  const focusElementId = listFocusElementIdFromHref(story.href);

  return (
    <article
      id={focusElementId ?? undefined}
      className={`${styles.storyCard} ${STATE_CLASS[state]}`}
      data-card-state={state}
      style={style}
      aria-labelledby={`featured-story-${story.id}-title`}
      aria-hidden={
        !isMobile && (state === 'prev' || state === 'next' || state === 'queued')
      }
    >
      <div className={styles.imagePanel}>
        <FeaturedStoryImage
          src={story.imageSrc}
          alt={story.imageAlt}
          priority={priority}
        />
      </div>

      <div className={styles.contentPanel}>
        <div className={styles.contentBody}>
          <span className={styles.tag}>{story.tag}</span>

          <h3
            id={`featured-story-${story.id}-title`}
            className={styles.storyTitle}
          >
            {story.title}
          </h3>

          {story.description ? (
            <p className={styles.storyDescription}>{story.description}</p>
          ) : null}

          <Link
            href={story.href}
            prefetch={false}
            className={`ux4g-btn ux4g-btn-outline-primary ux4g-btn-md ${styles.readStoryBtn}`}
            onClick={() => rememberStoryListFocus(story.href, story.id)}
          >
            Read Story
            <CtaArrowIcon size={24} />
          </Link>
        </div>

        <div className={styles.metaRow}>
          <span className={styles.metaAuthor}>
            {story.author}
            {story.location ? `, ${story.location}` : ''}
          </span>
          <span className={styles.metaDivider} aria-hidden="true" />
          <span className={styles.metaItem}>
            <CalendarIcon />
            {story.date}
          </span>
        </div>
      </div>
    </article>
  );
}
