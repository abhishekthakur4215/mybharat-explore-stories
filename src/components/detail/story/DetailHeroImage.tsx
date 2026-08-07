'use client';

import Image from '@/components/ui/AppImage';
import { useEffect, useState } from 'react';

import styles from './detail-story.module.css';

type DetailHeroImageProps = {
  src: string;
  alt: string;
  /** `contain` shows full cover without cropping (moderation review). */
  fit?: 'cover' | 'contain';
};

/** Hero image from API/CDN only — hidden when URL is missing or fails to load. */
export function DetailHeroImage({
  src,
  alt,
  fit = 'cover',
}: DetailHeroImageProps) {
  const trimmed = src.trim();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [trimmed]);

  if (!trimmed || failed) {
    return null;
  }

  if (fit === 'contain') {
    return (
      <div className={styles.heroImageContainWrap}>
        <Image
          src={trimmed}
          alt={alt}
          width={1600}
          height={900}
          priority
          quality={100}
          sizes="(max-width: 1200px) 100vw, 1100px"
          className={styles.heroImageContainEl}
          onError={() => setFailed(true)}
        />
      </div>
    );
  }

  return (
    <div className={styles.heroImage}>
      <Image
        src={trimmed}
        alt={alt}
        fill
        priority
        quality={100}
        sizes="(max-width: 960px) 100vw, 1200px"
        className={styles.heroImageEl}
        onError={() => setFailed(true)}
      />
    </div>
  );
}
