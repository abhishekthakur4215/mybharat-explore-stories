'use client';

import { CtaArrowIcon } from '@/components/icons/CtaArrowIcon';
import { ScrollToJourneysCta } from '@/components/landing/shared/ScrollToJourneysCta';
import { HERO_CONTENT } from '@/data/hero';

import styles from './hero.module.css';

type HeroExploreCtaProps = {
  className?: string;
};

export function HeroExploreCta({ className }: HeroExploreCtaProps) {
  return (
    <ScrollToJourneysCta className={className}>
      {HERO_CONTENT.primaryCta}
      <CtaArrowIcon size={24} onPrimary className={styles.primaryIcon} />
    </ScrollToJourneysCta>
  );
}
