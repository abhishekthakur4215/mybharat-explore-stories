import Image from '@/components/ui/AppImage';

import type { DetailPageContent } from '@/types/detail';

import styles from '../shared/detail.module.css';

type DetailHeroChangeProps = {
  content: DetailPageContent;
};

export function DetailHeroChange({ content }: DetailHeroChangeProps) {
  const isLarge = (content.changeVariant ?? 'large') === 'large';

  if (isLarge) {
    return (
      <div className={`${styles.heroChange} ${styles.heroChangeLarge}`}>
        <div className={styles.heroChangeLargeImage}>
          <Image
            src={content.imageSrc}
            alt={content.imageAlt}
            fill
            priority
            sizes="(max-width: 1280px) 100vw, 900px"
            className={styles.heroStoryImage}
          />
        </div>
      </div>
    );
  }

  return (
    <div className={styles.heroChange}>
      <div className={styles.heroChangeSideImage}>
        <Image
          src={content.imageSrc}
          alt={content.imageAlt}
          fill
          priority
          sizes="(max-width: 768px) 100vw, 380px"
          className={styles.heroStoryImage}
        />
      </div>
    </div>
  );
}

export function getChangePanelClass(content: DetailPageContent): string {
  const variant = content.changeVariant ?? 'large';
  if (variant === 'lavender') return styles.changePanelLavender;
  if (variant === 'blue') return styles.changePanelBlue;
  return styles.changePanelLarge;
}
