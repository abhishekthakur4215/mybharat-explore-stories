import { CalendarIcon } from '@/components/icons/StoryMetaIcons';
import { UnlikeIcon } from '@/components/icons/CommonDetailIcons';
import type { DetailPageContent } from '@/types/detail';

import styles from './detail.module.css';

type DetailMetaRowProps = {
  content: DetailPageContent;
};

function DurationIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" width="14" height="14" aria-hidden="true">
      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 14.5v-9l6 4.5-6 4.5z" />
    </svg>
  );
}

export function DetailMetaRow({ content }: DetailMetaRowProps) {
  const showDate = content.type !== 'moment';
  const showAuthor = content.type !== 'podcast';

  return (
    <div className={styles.metaRow}>
      {showAuthor ? (
        <>
          <span className={styles.metaAuthor}>
            {content.author}, {content.location}
          </span>
          {showDate || content.duration ? (
            <span className={styles.metaDivider} aria-hidden="true" />
          ) : null}
        </>
      ) : null}

      {showDate ? (
        <>
          <span className={styles.metaItem}>
            <CalendarIcon />
            {content.date}
          </span>
          {content.likes || content.duration ? (
            <span className={styles.metaDivider} aria-hidden="true" />
          ) : null}
        </>
      ) : null}

      {content.likes ? (
        <>
          <span className={styles.metaItem}>
            <UnlikeIcon size={16} />
            {content.likes}
            {!String(content.likes).toLowerCase().includes('like') ? ' Likes' : ''}
          </span>
          {content.duration ? (
            <span className={styles.metaDivider} aria-hidden="true" />
          ) : null}
        </>
      ) : null}

      {content.duration ? (
        <>
          {!content.likes && showDate ? (
            <span className={styles.metaDivider} aria-hidden="true" />
          ) : null}
          <span className={styles.metaItem}>
            <DurationIcon />
            {content.duration}
          </span>
        </>
      ) : null}
    </div>
  );
}
