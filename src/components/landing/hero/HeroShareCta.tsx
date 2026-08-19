'use client';

import type { MouseEvent } from 'react';
import Cookies from 'js-cookie';
import { useRouter } from 'next/navigation';

import { CtaArrowIcon } from '@/components/icons/CtaArrowIcon';
import { SUCCESS_STORIES_HOME_HREF } from '@/constants/constants';
import { HERO_CONTENT } from '@/data/hero';
import { redirectToPlatformRegister } from '@/lib/auth/route-guard';
import { markReturnParent } from '@/lib/navigation/return-nav';

import styles from './hero.module.css';

type HeroShareCtaProps = {
  className?: string;
};

/**
 * Share Your Story CTA — same auth gate as blog "Write a Blog":
 * no cookie `token` → platform `/yuva_register` (via `NEXT_PUBLIC_BASE_URL`).
 */
export function HeroShareCta({ className }: HeroShareCtaProps) {
  const router = useRouter();

  function onClick(event: MouseEvent<HTMLAnchorElement>) {
    event.preventDefault();
    const token = Cookies.get('token')?.trim();
    if (!token) {
      redirectToPlatformRegister();
      return;
    }
    markReturnParent(SUCCESS_STORIES_HOME_HREF);
    router.push(HERO_CONTENT.secondaryCtaHref);
  }

  return (
    <a
      href={HERO_CONTENT.secondaryCtaHref}
      className={className}
      onClick={onClick}
    >
      {HERO_CONTENT.secondaryCta}
      <CtaArrowIcon size={24} className={styles.secondaryIcon} />
    </a>
  );
}
