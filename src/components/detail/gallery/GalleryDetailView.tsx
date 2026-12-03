import Link from 'next/link';

import { UnlikeIcon } from '@/components/icons/CommonDetailIcons';
import { CtaArrowIcon } from '@/components/icons/CtaArrowIcon';
import { CalendarIcon } from '@/components/icons/StoryMetaIcons';
import { DetailBreadcrumb } from '@/components/detail/shared/DetailBreadcrumb';
import { DetailShareBar } from '@/components/detail/shared/DetailShareBar';
import { JourneyGalleryCard } from '@/components/landing/journeys/JourneyGalleryCard';
import journeysStyles from '@/components/landing/journeys/journeys.module.css';
import Image from '@/components/ui/AppImage';
import { JOURNEYS_GALLERY_HREF } from '@/data/journeys';
import type { GalleryDetailContent } from '@/lib/gallery-detail';

import styles from './detail-gallery.module.css';

type GalleryDetailViewProps = {
  content: GalleryDetailContent;
};

function EyeIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" width="16" height="16" aria-hidden="true">
      <path
        d="M1 8s3-5.5 7-5.5 7 5.5 7 5.5-3 5.5-7 5.5-7-5.5-7-5.5z"
        stroke="currentColor"
        strokeWidth="1.3"
      />
      <circle cx="8" cy="8" r="2.5" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}

export function GalleryDetailView({ content }: GalleryDetailViewProps) {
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
                <span className={styles.metaDivider} aria-hidden="true" />
                <span className={styles.metaItem}>
                  <EyeIcon />
                  {content.views}
                </span>
                <span className={styles.metaDivider} aria-hidden="true" />
                <span className={styles.metaItem}>
                  <UnlikeIcon size={16} />
                  {content.likes}
                </span>
              </div>

              <div className={styles.shareWrap}>
                <DetailShareBar
                  shareLabel="Share this Post"
                  likeLabel="Like this Post"
                  title={content.title}
                  description={content.description}
                />
              </div>
            </header>

            <hr className={styles.divider} />

            <section aria-label="Gallery photos" className={styles.photosGrid}>
              {content.photos.map((photo, index) => (
                <figure key={photo.id} className={styles.photoFigure}>
                  <div className={styles.photoImageWrap}>
                    <Image
                      src={photo.imageSrc}
                      alt={photo.imageAlt}
                      fill
                      priority={index < 2}
                      sizes="(max-width: 767px) 100vw, 50vw"
                      className={styles.photoImage}
                    />
                  </div>
                  <figcaption className={styles.photoCaption}>
                    {photo.caption}
                  </figcaption>
                </figure>
              ))}
            </section>
          </article>

          <hr className={styles.bottomDivider} />

          <section aria-labelledby="more-posts-heading">
            <div className={styles.moreHeader}>
              <div className={styles.moreHeadingWrap}>
                <h2 id="more-posts-heading" className={styles.moreTitle}>
                  More Posts
                </h2>
                <p className={styles.moreSubtitle}>
                  Explore powerful moments from awareness drives, youth campaigns,
                  workshops and community initiatives creating impact towards a Nasha
                  Mukt Bharat.
                </p>
              </div>

              <Link
                href={JOURNEYS_GALLERY_HREF}
                prefetch={false}
                className={`ux4g-btn ux4g-btn-primary ux4g-btn-md ${styles.viewAllBtn}`}
              >
                View All
                <CtaArrowIcon size={20} onPrimary />
              </Link>
            </div>

            <div className={journeysStyles.galleryGrid}>
              {content.morePosts.map((item) => (
                <JourneyGalleryCard key={item.id} story={item} />
              ))}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
