import Image from 'next/image';
import Link from 'next/link';

import { ArrowUpRightIcon } from '@/components/icons/StoryMetaIcons';
import { getDetailRoute, getRelatedContent } from '@/lib/detail-content';
import type { DetailPageContent } from '@/types/detail';

import styles from './detail-moment.module.css';

type DetailMomentRelatedProps = {
  content: DetailPageContent;
};

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" width="28" height="28" aria-hidden="true">
      <path
        d="M7 4.5L18.5 12 7 19.5V4.5z"
        stroke="white"
        strokeWidth="1.6"
        strokeLinejoin="round"
        fill="white"
        fillOpacity="0.2"
      />
    </svg>
  );
}

function VolumeIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" width="14" height="14" aria-hidden="true">
      <path
        d="M11 5L6 9H2v6h4l5 4V5z"
        stroke="white"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M15.5 8.5a4.5 4.5 0 010 7M18.5 6a8 8 0 010 12"
        stroke="white"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function DetailMomentRelated({ content }: DetailMomentRelatedProps) {
  const related = getRelatedContent('moment', content.relatedIds).slice(0, 4);

  if (related.length === 0) return null;

  return (
    <section className={styles.related} aria-labelledby="moment-related-heading">
      <div className={styles.relatedHeader}>
        <div className={styles.relatedHeaderText}>
          <h2 id="moment-related-heading" className={styles.relatedTitle}>
            More Reels
          </h2>
          <p className={styles.relatedSubtitle}>
            Explore powerful moments from awareness drives, youth campaigns,
            workshops and community initiatives creating impact across India.
          </p>
        </div>
        <Link
          href="/#moments-section"
          className={`ux4g-btn ux4g-btn-primary ux4g-btn-md ${styles.viewAllBtn}`}
        >
          View All
          <ArrowUpRightIcon />
        </Link>
      </div>

      <div className={styles.relatedTrack}>
        {related.map((item) => (
          <Link
            key={item.id}
            href={getDetailRoute('moment', item.id)}
            className={styles.relatedCardLink}
          >
            <div className={styles.relatedBorderWrap}>
              <div className={styles.relatedReel}>
                <Image
                  src={item.imageSrc}
                  alt={item.imageAlt}
                  fill
                  sizes="(max-width: 768px) 45vw, 240px"
                  className={styles.relatedImage}
                />
                <div className={styles.relatedOverlay} aria-hidden="true" />

                <div className={styles.relatedTop}>
                  <span className={styles.relatedTag}>{item.tag}</span>
                  <span className={styles.relatedMute} aria-hidden="true">
                    <VolumeIcon />
                  </span>
                </div>

                <span className={styles.relatedPlay} aria-hidden="true">
                  <PlayIcon />
                </span>

                <div className={styles.relatedBottom}>
                  <div className={styles.relatedBottomLeft}>
                    <p className={styles.relatedCardTitle}>{item.title}</p>
                    <p className={styles.relatedCardMeta}>
                      {item.author}, {item.location}
                    </p>
                  </div>
                  {item.duration ? (
                    <span className={styles.relatedDuration}>{item.duration}</span>
                  ) : null}
                </div>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
