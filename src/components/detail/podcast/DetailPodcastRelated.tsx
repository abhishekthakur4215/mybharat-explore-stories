import Link from 'next/link';

import { DetailPodcastEpisodeCard } from './DetailPodcastEpisodeCard';
import {
  getDetailRoute,
  getRelatedContent,
  podcastDetailToJourneyItem,
} from '@/lib/detail-content';
import { JOURNEYS_PODCASTS_HREF } from '@/data/journeys';
import type { DetailPageContent } from '@/types/detail';

import styles from './detail-podcast.module.css';

type DetailPodcastRelatedProps = {
  content: DetailPageContent;
};

export function DetailPodcastRelated({ content }: DetailPodcastRelatedProps) {
  const related =
    content.relatedItems?.length
      ? content.relatedItems
      : getRelatedContent('podcast', content.relatedIds);

  if (related.length === 0) return null;

  return (
    <section className={styles.related} aria-labelledby="podcast-related-heading">
      <div className={styles.relatedHeader}>
        <div className={styles.relatedHeaderText}>
          <h2 id="podcast-related-heading" className={styles.relatedTitle}>
            Explore all <span className={styles.relatedHighlight}>resources</span>
          </h2>
          <p className={styles.relatedSubtitle}>
            Explore powerful moments from awareness drives, youth campaigns,
            workshops and community initiatives creating impact towards a Nasha
            Mukt Bharat.
          </p>
        </div>
        <Link
          href={JOURNEYS_PODCASTS_HREF}
          className={`ux4g-btn ux4g-btn-outline-primary ux4g-btn-md ${styles.viewAllBtn}`}
        >
          View All
        </Link>
      </div>

      <div className={styles.relatedList}>
        {related.map((item) => (
          <DetailPodcastEpisodeCard
            key={item.id}
            story={podcastDetailToJourneyItem(item)}
            href={getDetailRoute('podcast', item.id)}
          />
        ))}
      </div>
    </section>
  );
}
