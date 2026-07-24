import Image from '@/components/ui/AppImage';
import Link from 'next/link';

import { ArrowUpRightIcon } from '@/components/icons/StoryMetaIcons';
import { publicAssetCssUrl } from '@/constants/constants';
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
          <h2
            id="moment-related-heading"
            className={`ux4g-text ux4g-fs-32 ux4g-fw-semibold ux4g-lh-36 ${styles.relatedTitle}`}
          >
            More Reels
          </h2>
          <p
            className={`ux4g-text ux4g-fs-16 ux4g-fw-regular ux4g-lh-24 ux4g-text-neutral-secondary ${styles.relatedSubtitle}`}
          >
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
            <div className={`ux4g-card ${styles.relatedBorderWrap}`}>
              <div className={styles.relatedReel}>
                <div
                  className={styles.relatedMedia}
                  style={{ backgroundImage: publicAssetCssUrl(item.imageSrc) }}
                >
                  <Image
                    src={item.imageSrc}
                    alt={item.imageAlt}
                    fill
                    sizes="(max-width: 768px) 45vw, 240px"
                    className={styles.relatedImage}
                  />
                </div>
                <div className={styles.relatedOverlay} aria-hidden="true" />

                <div className={styles.relatedTop}>
                  <span
                    className={`ux4g-tag-outline-neutral ux4g-bg-neutral-elevated ${styles.relatedTag}`}
                  >
                    {item.tag}
                  </span>
                  <span className={styles.relatedMute} aria-hidden="true">
                    <VolumeIcon />
                  </span>
                </div>

                <span className={styles.relatedPlay} aria-hidden="true">
                  <PlayIcon />
                </span>

                <div className={styles.relatedBottom}>
                  <div className={styles.relatedBottomLeft}>
                    <p
                      className={`ux4g-text ux4g-text-white ux4g-fs-16 ux4g-fw-semibold ux4g-lh-20 ${styles.relatedCardTitle}`}
                    >
                      {item.title}
                    </p>
                    <p
                      className={`ux4g-text ux4g-text-white ux4g-fs-14 ux4g-fw-regular ux4g-lh-18 ${styles.relatedCardMeta}`}
                    >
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
