import Image from '@/components/ui/AppImage';

import type { DetailPageContent } from '@/types/detail';

import styles from '../shared/detail.module.css';

type DetailHeroStoryProps = {
  content: DetailPageContent;
};

export function DetailHeroStory({ content }: DetailHeroStoryProps) {
  return (
    <div className={styles.heroStory}>
      <Image
        src={content.imageSrc}
        alt={content.imageAlt}
        fill
        priority
        sizes="(max-width: 1280px) 100vw, 1280px"
        className={styles.heroStoryImage}
      />
    </div>
  );
}
