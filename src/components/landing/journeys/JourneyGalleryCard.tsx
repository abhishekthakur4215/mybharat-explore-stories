import Link from 'next/link';

import Image from '@/components/ui/AppImage';
import type { JourneyItem } from '@/data/journeys';
import { getGalleryDetailRoute } from '@/lib/gallery-detail';

import styles from './journeys.module.css';

type JourneyGalleryCardProps = {
  story: JourneyItem;
};

export function JourneyGalleryCard({ story }: JourneyGalleryCardProps) {
  const href = story.href ?? getGalleryDetailRoute(story.id);

  return (
    <Link
      href={href}
      prefetch={false}
      className={styles.galleryCardLink}
      aria-label={story.title}
    >
      <article className={styles.galleryCard}>
        <div className={styles.galleryImageWrapper}>
          <Image
            src={story.imageSrc}
            alt={story.imageAlt}
            fill
            sizes="(max-width: 767px) 50vw, (max-width: 1023px) 33vw, 25vw"
            className={styles.galleryImage}
          />
        </div>
      </article>
    </Link>
  );
}
