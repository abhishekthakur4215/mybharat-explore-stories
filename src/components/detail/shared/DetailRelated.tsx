import Image from '@/components/ui/AppImage';
import Link from 'next/link';

import { getDetailRoute, getRelatedContent } from '@/lib/detail-content';
import type { DetailContentType, DetailPageContent } from '@/types/detail';

import styles from './detail.module.css';

type DetailRelatedProps = {
  content: DetailPageContent;
};

const RELATED_TITLES: Record<DetailContentType, string> = {
  story: 'More Youth Stories',
  podcast: 'More Episodes',
  change: 'More Stories Creating Change',
  moment: 'More Moments',
};

export function DetailRelated({ content }: DetailRelatedProps) {
  const related =
    content.relatedItems ??
    getRelatedContent(content.type, content.relatedIds);

  if (related.length === 0) return null;

  if (content.type === 'moment') {
    return (
      <section className={styles.related} aria-labelledby="related-heading">
        <h2 id="related-heading" className={styles.relatedTitle}>
          {RELATED_TITLES.moment}
        </h2>
        <div className={styles.relatedReelGrid}>
          {related.map((item) => (
            <Link
              key={item.id}
              href={getDetailRoute('moment', item.id)}
              className={styles.relatedReelCard}
            >
              <div className={styles.relatedReelBorder}>
                <div className={styles.relatedReelInner}>
                  <Image
                    src={item.imageSrc}
                    alt={item.imageAlt}
                    fill
                    sizes="200px"
                    className={styles.relatedImage}
                  />
                </div>
              </div>
              <p className={styles.relatedCardTitle}>{item.title}</p>
            </Link>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className={styles.related} aria-labelledby="related-heading">
      <h2 id="related-heading" className={styles.relatedTitle}>
        {RELATED_TITLES[content.type]}
      </h2>
      <div className={styles.relatedGrid}>
        {related.map((item) => (
          <Link
            key={item.id}
            href={getDetailRoute(content.type, item.id)}
            className={styles.relatedCard}
          >
            <div className={styles.relatedImageWrap}>
              <Image
                src={item.imageSrc}
                alt={item.imageAlt}
                fill
                sizes="(max-width: 768px) 100vw, 33vw"
                className={styles.relatedImage}
              />
            </div>
            <div className={styles.relatedBody}>
              <span className={`ux4g-tag ux4g-tag-neutral ${styles.relatedTag}`}>
                {item.tag}
              </span>
              <h3 className={styles.relatedCardTitle}>{item.title}</h3>
              <p className={styles.relatedMeta}>
                {item.author}, {item.location}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
