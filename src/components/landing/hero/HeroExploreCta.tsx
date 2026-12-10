'use client';

import Link from 'next/link';

import { CtaArrowIcon } from '@/components/icons/CtaArrowIcon';
import { HERO_CONTENT } from '@/data/hero';

import styles from './hero.module.css';

type HeroExploreCtaProps = {
  className?: string;
};

export function HeroExploreCta({ className }: HeroExploreCtaProps) {
  return (
    <Link href={HERO_CONTENT.primaryCtaHref} className={className}>
      {HERO_CONTENT.primaryCta}
      <CtaArrowIcon size={24} onPrimary className={styles.primaryIcon} />
    </Link>
  );
}
