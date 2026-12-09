import Link from 'next/link';

import { UnlikeIcon, ViewIcon } from '@/components/icons/CommonDetailIcons';
import { CtaArrowIcon } from '@/components/icons/CtaArrowIcon';
import { CalendarIcon } from '@/components/icons/StoryMetaIcons';
import { DetailBreadcrumb } from '@/components/detail/shared/DetailBreadcrumb';
import { DetailShareBar } from '@/components/detail/shared/DetailShareBar';
import { JourneyVideoCard } from '@/components/landing/journeys/JourneyVideoCard';
import journeysStyles from '@/components/landing/journeys/journeys.module.css';
import { JOURNEYS_VIDEOS_HREF } from '@/data/journeys';
import type { VideoDetailContent } from '@/lib/video-detail';

import { VideoDetailPlayer } from './VideoDetailPlayer';
import styles from './detail-video.module.css';

type VideoDetailViewProps = {
  content: VideoDetailContent;
};

function WatchDurationIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" width="16" height="16" aria-hidden="true">
      <polygon
        points="4 2.5 13 8 4 13.5 4 2.5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function VideoDetailView({ content }: VideoDetailViewProps) {
  return (
    <div className={`ux4g-container-fluid ${styles.page}`}>
      <main id="main-content" className={styles.main}>
        <div className={`ux4g-container-fluid ${styles.container}`}>
          <DetailBreadcrumb content={{ title: content.title }} />

          <article>
            <header className={styles.header}>
              {content.tags.length > 0 ? (
                <div className={styles.tags}>
                  {content.tags.map((tag) => (
                    <span key={tag} className={styles.tag}>
                      {tag}
                    </span>
                  ))}
                </div>
              ) : null}

              <h1
                className={`ux4g-text ux4g-fs-40 ux4g-fw-semibold ux4g-lh-52 ${styles.title}`}
              >
                {content.title}
              </h1>

              <p
                className={`ux4g-text ux4g-fs-16 ux4g-fw-regular ux4g-lh-24 ${styles.description}`}
              >
                {content.description}
              </p>

              <div className={styles.metaRow}>
                <span className={styles.metaAuthor}>
                  {content.author} , {content.location}
                </span>
                <span className={styles.metaDivider} aria-hidden="true" />
                <span className={styles.metaItem}>
                  <CalendarIcon />
                  {content.date}
                </span>
                {content.duration ? (
                  <>
                    <span className={styles.metaDivider} aria-hidden="true" />
                    <span className={styles.metaItem}>
                      <WatchDurationIcon />
                      {content.duration}
                    </span>
                  </>
                ) : null}
                {content.views !== undefined ? (
                  <>
                    <span className={styles.metaDivider} aria-hidden="true" />
                    <span className={styles.metaItem} data-testid="video-views-meta">
                      <ViewIcon size={16} />
                      {content.views}
                    </span>
                  </>
                ) : null}
                <span className={styles.metaDivider} aria-hidden="true" />
                <span className={styles.metaItem} data-testid="video-likes-meta">
                  <UnlikeIcon size={16} />
                  {content.likes}
                </span>
              </div>

              <div className={styles.shareWrap}>
                <DetailShareBar
                  shareLabel="Share this Video"
                  likeLabel="Like this Video"
                  title={content.title}
                  description={content.description}
                />
              </div>
            </header>

            <hr className={styles.divider} />

            <section aria-label="Video player" className={styles.playerSection}>
              <VideoDetailPlayer
                title={content.title}
                imageSrc={content.imageSrc}
                imageAlt={content.imageAlt}
                videoSrc={content.videoSrc}
                duration={content.duration}
              />
            </section>

            <section
              aria-labelledby="about-video-heading"
              className={`ux4g-card ${styles.aboutCard}`}
            >
              <div className={`ux4g-card-body ${styles.aboutInner}`}>
                <h2
                  id="about-video-heading"
                  className={`ux4g-card-title ${styles.aboutTitle}`}
                >
                  About The Video
                </h2>
                <div className={styles.aboutBody}>
                  {content.aboutParagraphs.map((paragraph, index) => (
                    <p key={index}>{paragraph}</p>
                  ))}
                </div>
              </div>
            </section>
          </article>

          <hr className={styles.bottomDivider} />

          <section aria-labelledby="more-videos-heading">
            <div className={styles.moreHeader}>
              <div className={styles.moreHeadingWrap}>
                <h2 id="more-videos-heading" className={styles.moreTitle}>
                  More Videos
                </h2>
                <p className={styles.moreSubtitle}>
                  Explore powerful moments from awareness drives, youth campaigns,
                  workshops and community initiatives creating impact towards a Nasha
                  Mukt Bharat.
                </p>
              </div>

              <Link
                href={JOURNEYS_VIDEOS_HREF}
                prefetch={false}
                className={`ux4g-btn ux4g-btn-primary ux4g-btn-md ${styles.viewAllBtn}`}
              >
                View All
                <CtaArrowIcon size={20} onPrimary />
              </Link>
            </div>

            <div className={journeysStyles.cardsGrid}>
              {content.moreVideos.map((item) => (
                <JourneyVideoCard key={item.id} story={item} />
              ))}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
