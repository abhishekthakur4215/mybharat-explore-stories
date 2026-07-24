'use client';

import Image from '@/components/ui/AppImage';
import { useEffect, useState } from 'react';

import { BLOG_FALLBACK_IMAGE } from '@/lib/api/blog-config';

import styles from './detail-story.module.css';

type DetailHeroImageProps = {
  src: string;
  alt: string;
  /** `contain` shows full cover without cropping (moderation review). */
  fit?: 'cover' | 'contain';
};

/** Hero with fallback when CDN returns 403/missing for moderation/blog covers. */
export function DetailHeroImage({
  src,
  alt,
  fit = 'cover',
}: DetailHeroImageProps) {
  const [currentSrc, setCurrentSrc] = useState(src || BLOG_FALLBACK_IMAGE);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setCurrentSrc(src || BLOG_FALLBACK_IMAGE);
    setFailed(false);
  }, [src]);

  const handleError = () => {
    if (currentSrc !== BLOG_FALLBACK_IMAGE) {
      setCurrentSrc(BLOG_FALLBACK_IMAGE);
    } else {
      setFailed(true);
    }
  };

  if (fit === 'contain') {
    return (
      <div className={styles.heroImageContainWrap}>
        {failed ? (
          <div className={styles.heroImagePlaceholder} aria-hidden="true" />
        ) : (
          <Image
            src={currentSrc}
            alt={alt}
            width={1600}
            height={900}
            priority
            quality={100}
            sizes="(max-width: 1200px) 100vw, 1100px"
            className={styles.heroImageContainEl}
            onError={handleError}
          />
        )}
      </div>
    );
  }

  return (
    <div className={styles.heroImage}>
      {!failed ? (
        <Image
          src={currentSrc}
          alt={alt}
          fill
          priority
          quality={100}
          sizes="(max-width: 960px) 100vw, 1200px"
          className={styles.heroImageEl}
          onError={handleError}
        />
      ) : (
        <div className={styles.heroImagePlaceholder} aria-hidden="true" />
      )}
    </div>
  );
}
