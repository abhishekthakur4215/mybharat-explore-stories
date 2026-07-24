import Image from '@/components/ui/AppImage';

import { HERO_COLLAGE_IMAGES } from '@/data/hero';

import styles from './hero.module.css';

function CollageGroup({ groupKey }: { groupKey: string }) {
  return (
    <div className={styles.collageGroup} aria-hidden={groupKey !== 'a'}>
      {HERO_COLLAGE_IMAGES.map((image) => (
        <div
          key={`${groupKey}-${image.src}`}
          className={styles.collageItem}
          style={{
            height: image.height,
            borderRadius: image.radius,
          }}
        >
          <Image
            src={image.src}
            alt={groupKey === 'a' ? image.alt : ''}
            width={image.width}
            height={image.height}
            sizes="330px"
          />
        </div>
      ))}
    </div>
  );
}

export function HeroCollage() {
  return (
    <div className={styles.collageWrap} aria-label="Featured youth stories gallery">
      <div className={styles.collageTrack}>
        <CollageGroup groupKey="a" />
        <CollageGroup groupKey="b" />
      </div>
    </div>
  );
}
