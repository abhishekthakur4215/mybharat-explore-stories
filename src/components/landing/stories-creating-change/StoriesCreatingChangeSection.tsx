import { ArrowUpRightIcon } from '@/components/icons/StoryMetaIcons';
import { STORIES_CREATING_CHANGE_CONTENT } from '@/data/stories-creating-change';
import type { BlogStoryCard, ChangeStorySideCard } from '@/types/blog';

import { ChangeStoryLargeCard } from './ChangeStoryLargeCard';
import { ChangeStorySmallCard } from './ChangeStorySmallCard';
import styles from './stories-creating-change.module.css';

type StoriesCreatingChangeSectionProps = {
  featured?: BlogStoryCard;
  sideStories: ChangeStorySideCard[];
};

export function StoriesCreatingChangeSection({
  featured,
  sideStories,
}: StoriesCreatingChangeSectionProps) {
  return (
    <section
      className={styles.section}
      id="stories-creating-change"
      aria-labelledby="change-heading"
    >
      <div className={styles.container}>
        <header className={styles.sectionHeader}>
          <div className={styles.headerLeft}>
            <h2 id="change-heading" className={styles.sectionTitle}>
              {STORIES_CREATING_CHANGE_CONTENT.titlePrefix}{' '}
              <span className={styles.titleHighlight}>
                {STORIES_CREATING_CHANGE_CONTENT.titleHighlight}
              </span>
            </h2>
            <p className={styles.sectionSubtitle}>
              {STORIES_CREATING_CHANGE_CONTENT.subtitle}
            </p>
          </div>

          <a
            href="#"
            className={`ux4g-btn ux4g-btn-primary ux4g-btn-md ${styles.viewAllBtn}`}
          >
            {STORIES_CREATING_CHANGE_CONTENT.viewAllLabel}
            <ArrowUpRightIcon />
          </a>
        </header>

        {featured ? (
          <div className={styles.grid}>
            <ChangeStoryLargeCard story={featured} />

            <div className={styles.sideCards}>
              {sideStories.map((story) => (
                <ChangeStorySmallCard key={story.id} story={story} />
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
