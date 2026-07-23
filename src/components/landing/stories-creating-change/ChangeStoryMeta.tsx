import { CalendarIcon, HeartIcon } from '@/components/icons/StoryMetaIcons';

import styles from './stories-creating-change.module.css';

type ChangeStoryMetaProps = {
  author: string;
  location?: string;
  date: string;
  likes?: string;
};

export function ChangeStoryMeta({
  author,
  location,
  date,
  likes,
}: ChangeStoryMetaProps) {
  return (
    <div className={styles.metaRow}>
      <span className={styles.metaAuthor}>
        {author}
        {location ? `, ${location}` : ''}
      </span>
      <span className={styles.metaDivider} aria-hidden="true" />
      <span className={styles.metaItem}>
        <CalendarIcon />
        {date}
      </span>
      {likes ? (
        <>
          <span className={styles.metaDivider} aria-hidden="true" />
          <span className={styles.metaItem}>
            <HeartIcon />
            {likes}
          </span>
        </>
      ) : null}
    </div>
  );
}
