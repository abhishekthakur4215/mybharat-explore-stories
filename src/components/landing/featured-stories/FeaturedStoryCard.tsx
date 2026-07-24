import Image from '@/components/ui/AppImage';
import Link from 'next/link';

import {
  ArrowUpRightIcon,
  CalendarIcon,
} from '@/components/icons/StoryMetaIcons';
import type { BlogStoryCard } from '@/types/blog';

import styles from './featured-stories.module.css';

type CardState = 'prev' | 'active' | 'next' | 'entering';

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
};

export function FeaturedStoryCard({
  story,
  state,
  style,
  priority = false,
  isMobile = false,
}: FeaturedStoryCardProps) {
  return (
    <article
      className={`${styles.storyCard} ${STATE_CLASS[state]}`}
      style={style}
      aria-labelledby={`featured-story-${story.id}-title`}
      aria-hidden={!isMobile && (state === 'prev' || state === 'next')}
    >
      <div className={styles.imagePanel}>
        <Image
          src={story.imageSrc}
          alt={story.imageAlt}
          fill
          sizes="(max-width: 1024px) 100vw, 450px"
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
            className={`ux4g-btn ux4g-btn-outline-primary ux4g-btn-md ${styles.readStoryBtn}`}
          >
            Read Story
            <ArrowUpRightIcon />
          </Link>
        </div>

        <div className={styles.metaRow}>
          <span className={styles.metaAuthor}>{story.author}</span>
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
