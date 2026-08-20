'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';

import { MaskedAssetIcon } from '@/components/icons/MaskedAssetIcon';
import { getCdnAssetUrl } from '@/utils/cdn';
import { MODERATION_NAV } from '@/data/moderation';
import { MODERATION_PATHS } from '@/lib/api/moderation';
import type { ModerationNavIcon } from '@/types/moderation';

import styles from './moderation.module.css';

function MenuIcon() {
  return (
    <MaskedAssetIcon src="/images/common/drawericon.svg" size={20} />
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 20 20" width="20" height="20" fill="none" aria-hidden="true">
      <path
        d="M15 5L5 15M5 5l10 10"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CollapseIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <mask
        id="moderationSidebarCollapseMask"
        style={{ maskType: 'alpha' }}
        maskUnits="userSpaceOnUse"
        x="0"
        y="0"
        width="24"
        height="24"
      >
        <rect width="24" height="24" fill="#D9D9D9" />
      </mask>
      <g mask="url(#moderationSidebarCollapseMask)">
        <path
          d="M16.5 16V8L12.5 12L16.5 16ZM5 21C4.45 21 3.97917 20.8042 3.5875 20.4125C3.19583 20.0208 3 19.55 3 19V5C3 4.45 3.19583 3.97917 3.5875 3.5875C3.97917 3.19583 4.45 3 5 3H19C19.55 3 20.0208 3.19583 20.4125 3.5875C20.8042 3.97917 21 4.45 21 5V19C21 19.55 20.8042 20.0208 20.4125 20.4125C20.0208 20.8042 19.55 21 19 21H5ZM8 19V5H5V19H8ZM10 19H19V5H10V19Z"
          fill="currentColor"
        />
      </g>
    </svg>
  );
}

function NavIcon({ name }: { name: ModerationNavIcon }) {
  const src =
    name === 'clock'
      ? getCdnAssetUrl('common/pendingicon.svg')
      : name === 'tick'
        ? getCdnAssetUrl('common/approvedicon.svg')
        : getCdnAssetUrl('common/featuredicon.svg');

  return <MaskedAssetIcon src={src} size={20} />;
}

function normalizeModerationPath(path: string): string {
  const trimmed = path.trim();
  if (trimmed.length > 1 && trimmed.endsWith('/')) {
    return trimmed.slice(0, -1);
  }
  return trimmed;
}

function isNavActive(
  pathname: string,
  href: string,
  from?: string | null,
): boolean {
  const currentPath = normalizeModerationPath(pathname);
  const targetPath = normalizeModerationPath(href);

  if (currentPath === targetPath) return true;

  if (currentPath.startsWith('/review-submission')) {
    if (targetPath === MODERATION_PATHS.approved && from === 'approved') {
      return true;
    }
    if (targetPath === MODERATION_PATHS.pending && from !== 'approved') {
      return true;
    }
  }

  return false;
}

function ModerationSidebarInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const from = searchParams.get('from');
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };

    document.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileOpen]);

  const showLabels = !collapsed || mobileOpen;

  return (
    <>
      {!mobileOpen ? (
        <div className={styles.mobileBar}>
          <button
            type="button"
            className={styles.mobileBarBtn}
            aria-label="Open moderator navigation"
            aria-expanded={false}
            aria-controls="moderation-sidebar"
            onClick={() => setMobileOpen(true)}
          >
            <span className={styles.sidebarBrandIcon}>
              <MenuIcon />
            </span>
            <span className={styles.sidebarBrandLabel}>Moderator</span>
          </button>
        </div>
      ) : null}

      {mobileOpen ? (
        <button
          type="button"
          className={styles.sidebarBackdrop}
          aria-label="Close moderator navigation"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      <aside
        id="moderation-sidebar"
        className={`${styles.sidebar} ${collapsed ? styles.sidebarCollapsed : ''} ${mobileOpen ? styles.sidebarMobileOpen : ''}`}
        aria-label="Moderator navigation"
      >
        <div className={styles.mobileCloseHeader}>
          <button
            type="button"
            className={styles.mobileCloseBtn}
            aria-label="Close sidebar"
            onClick={() => setMobileOpen(false)}
          >
            <CloseIcon />
          </button>
        </div>

        <div className={styles.sidebarBrand}>
          <button
            type="button"
            className={styles.sidebarBrandBtn}
            aria-label={
              mobileOpen
                ? 'Close sidebar'
                : collapsed
                  ? 'Expand sidebar'
                  : 'Collapse sidebar'
            }
            onClick={() => {
              if (mobileOpen) {
                setMobileOpen(false);
                return;
              }
              setCollapsed((prev) => !prev);
            }}
          >
            <span className={styles.sidebarBrandIcon}>
              <MenuIcon />
            </span>
          </button>
          {showLabels ? (
            <span className={styles.sidebarBrandLabel}>Moderator</span>
          ) : null}
        </div>

        <div className={styles.sidebarBody}>
          <nav className={styles.sidebarNav}>
            {MODERATION_NAV.map((item) => {
              const active = isNavActive(pathname, item.href, from);
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  prefetch={false}
                  className={`${styles.navItem} ${active ? styles.navItemActive : ''}`}
                  aria-current={active ? 'page' : undefined}
                  title={item.label}
                  onClick={() => setMobileOpen(false)}
                >
                  {item.icon ? (
                    <span className={styles.navItemIcon}>
                      <NavIcon name={item.icon} />
                    </span>
                  ) : null}
                  {showLabels ? (
                    <span className={styles.navItemLabel}>{item.label}</span>
                  ) : null}
                </Link>
              );
            })}
          </nav>

          {!collapsed ? (
            <button
              type="button"
              className={styles.sidebarCollapseFab}
              aria-label="Collapse sidebar"
              onClick={() => setCollapsed(true)}
            >
              <CollapseIcon />
            </button>
          ) : null}
        </div>
      </aside>
    </>
  );
}

export function ModerationSidebar() {
  return (
    <Suspense
      fallback={
        <aside className={styles.sidebar} aria-label="Moderator navigation" />
      }
    >
      <ModerationSidebarInner />
    </Suspense>
  );
}
