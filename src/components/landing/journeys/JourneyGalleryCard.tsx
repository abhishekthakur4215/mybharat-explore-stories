import Image from '@/components/ui/AppImage';

import type { JourneyItem } from '@/data/journeys';

import styles from './journeys.module.css';

type JourneyGalleryCardProps = {
  story: JourneyItem;
};

export function JourneyGalleryCard({ story }: JourneyGalleryCardProps) {
  return (
    <article className={`ux4g-card ${styles.galleryCard}`} aria-label={story.title}>
      <div className={styles.galleryImageWrapper}>
        <Image
          src={story.imageSrc}
          alt={story.imageAlt}
          fill
          sizes="(max-width: 768px) 50vw, 25vw"
          className={styles.galleryImage}
        />
      </div>
    </article>
  );
}
