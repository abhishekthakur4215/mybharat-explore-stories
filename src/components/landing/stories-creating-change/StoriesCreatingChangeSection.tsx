'use client';

import { useEffect, useState } from 'react';

import { CtaArrowIcon } from '@/components/icons/CtaArrowIcon';
import { ScrollToJourneysCta } from '@/components/landing/shared/ScrollToJourneysCta';
import { STORIES_CREATING_CHANGE_CONTENT } from '@/data/stories-creating-change';
import { useSectionInView } from '@/hooks/useSectionInView';
import { loadChangeSectionStories } from '@/lib/api/landing-sections';
import type { BlogStoryCard, ChangeStorySideCard } from '@/types/blog';

import { ChangeStoryLargeCard } from './ChangeStoryLargeCard';
import { ChangeStorySmallCard } from './ChangeStorySmallCard';
import styles from './stories-creating-change.module.css';

type StoriesCreatingChangeSectionProps = {
  featured?: BlogStoryCard;
  /** When omitted, the section fetches articles when it nears the viewport. */
  sideStories?: ChangeStorySideCard[];
  isLoading?: boolean;
};

export function StoriesCreatingChangeSection({
  featured: controlledFeatured,
  sideStories: controlledSideStories,
  isLoading: controlledLoading,
}: StoriesCreatingChangeSectionProps) {
  const isControlled = controlledSideStories !== undefined;
  const { ref, hasBeenVisible } = useSectionInView({
    sectionId: 'stories-creating-change',
    enabled: !isControlled,
  });
  const [loadedFeatured, setLoadedFeatured] = useState<BlogStoryCard | undefined>();
  const [loadedSideStories, setLoadedSideStories] = useState<ChangeStorySideCard[]>(
    [],
  );
  const [lazyLoading, setLazyLoading] = useState(false);

  useEffect(() => {
    if (isControlled || !hasBeenVisible) return;
    let cancelled = false;
    setLazyLoading(true);
    void loadChangeSectionStories().then((next) => {
      if (cancelled) return;
      setLoadedFeatured(next.changeFeatured);
      setLoadedSideStories(next.changeSide);
      setLazyLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [hasBeenVisible, isControlled]);

  const featured = isControlled ? controlledFeatured : loadedFeatured;
  const sideStories = isControlled ? controlledSideStories : loadedSideStories;
  const isLoading = isControlled ? Boolean(controlledLoading) : lazyLoading;

  return (
    <section
      ref={ref}
      className={`ux4g-container-fluid ${styles.section}`}
      id="stories-creating-change"
      aria-labelledby="change-heading"
      aria-busy={isLoading}
    >
      <div className={`ux4g-container-fluid ${styles.container}`}>
        <header className={styles.sectionHeader}>
          <div className={styles.headerLeft}>
            <h2
              id="change-heading"
              className={`ux4g-text ux4g-fs-40 ux4g-fw-semibold ux4g-lh-52 ${styles.sectionTitle}`}
            >
              {STORIES_CREATING_CHANGE_CONTENT.titlePrefix}{' '}
              <span className="ux4g-text-primary">
                {STORIES_CREATING_CHANGE_CONTENT.titleHighlight}
              </span>
            </h2>
            <p
              className={`ux4g-text ux4g-fs-16 ux4g-fw-regular ux4g-lh-24 ${styles.sectionSubtitle}`}
            >
              {STORIES_CREATING_CHANGE_CONTENT.subtitle}
            </p>
          </div>

          <ScrollToJourneysCta
            tab="articles"
            className={`ux4g-btn ux4g-btn-primary ux4g-btn-md ${styles.viewAllBtn}`}
          >
            {STORIES_CREATING_CHANGE_CONTENT.viewAllLabel}
            <CtaArrowIcon size={24} onPrimary />
          </ScrollToJourneysCta>
        </header>

        {isLoading ? (
          <p className={styles.loadingState} role="status" aria-live="polite">
            Fetching stories…
          </p>
        ) : featured ? (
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
