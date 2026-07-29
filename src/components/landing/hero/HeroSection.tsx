import Link from 'next/link';

import { withAppBasePath } from '@/constants/constants';
import { HERO_CONTENT } from '@/data/hero';

import { HeroCollage } from './HeroCollage';
import { HeroExploreCta } from './HeroExploreCta';
import styles from './hero.module.css';

export function HeroSection() {
  return (
    <section className={`ux4g-container-fluid ${styles.hero}`} aria-labelledby="hero-heading">
      <div className={styles.background} aria-hidden="true" />

      <div className={`ux4g-container-fluid ${styles.foreground}`}>
        <div className={styles.content}>
          <div className={styles.heading}>
            <h1
              id="hero-heading"
              className={`ux4g-text ux4g-fs-40 ux4g-fw-semibold ux4g-lh-52 ${styles.title}`}
            >
              {HERO_CONTENT.titlePrefix}{' '}
              <span className={`ux4g-text-primary ${styles.titleHighlight}`}>
                {HERO_CONTENT.titleHighlight}
              </span>
            </h1>
            <p
              className={`ux4g-text ux4g-fs-16 ux4g-fw-regular ux4g-lh-24 ${styles.description}`}
            >
              {HERO_CONTENT.description}
            </p>
          </div>

          <div className={styles.ctas}>
            <HeroExploreCta
              className={`ux4g-btn ux4g-btn-primary ux4g-btn-md ${styles.primaryBtn}`}
            />
            <Link
              href={HERO_CONTENT.secondaryCtaHref}
              className={`ux4g-btn ux4g-btn-outline-primary ux4g-btn-md ${styles.secondaryBtn}`}
            >
              {HERO_CONTENT.secondaryCta}
              {/* SVG: skip optimizer — next/image often 400s on .svg under basePath */}
              <img
                src={withAppBasePath('/images/hero/arrow-up-right.svg')}
                alt=""
                width={24}
                height={24}
                className={styles.secondaryIcon}
                aria-hidden="true"
              />
            </Link>
          </div>
        </div>

        <HeroCollage />
      </div>
    </section>
  );
}
