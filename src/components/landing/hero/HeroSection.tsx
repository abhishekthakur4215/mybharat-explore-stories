import Image from 'next/image';
import Link from 'next/link';

import { HERO_CONTENT } from '@/data/hero';

import { HeroCollage } from './HeroCollage';
import { HeroExploreCta } from './HeroExploreCta';
import styles from './hero.module.css';

export function HeroSection() {
  return (
    <section className={styles.hero} aria-labelledby="hero-heading">
      <div className={styles.background} aria-hidden="true" />

      <div className={styles.foreground}>
        <div className={styles.content}>
          <div className={styles.heading}>
            <h1 id="hero-heading" className={styles.title}>
              {HERO_CONTENT.titlePrefix}{' '}
              <span className={styles.titleHighlight}>
                {HERO_CONTENT.titleHighlight}
              </span>
            </h1>
            <p className={styles.description}>{HERO_CONTENT.description}</p>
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
              <Image
                src="/images/hero/arrow-up-right.svg"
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
