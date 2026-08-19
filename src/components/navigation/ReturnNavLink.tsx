'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { MouseEvent, ReactNode } from 'react';

import { consumeReturnParent } from '@/lib/navigation/return-nav';

type ReturnNavLinkProps = {
  href: string;
  children: ReactNode;
  className?: string;
  prefetch?: boolean;
};

/**
 * Upward navigation link — pops history when a return marker exists,
 * otherwise replaces the current entry (no duplicate stack entries).
 */
export function ReturnNavLink({
  href,
  children,
  className,
  prefetch = false,
}: ReturnNavLinkProps) {
  const router = useRouter();

  function onClick(event: MouseEvent<HTMLAnchorElement>) {
    if (consumeReturnParent(href)) {
      event.preventDefault();
      router.back();
    }
  }

  return (
    <Link
      href={href}
      prefetch={prefetch}
      replace
      className={className}
      onClick={onClick}
    >
      {children}
    </Link>
  );
}
