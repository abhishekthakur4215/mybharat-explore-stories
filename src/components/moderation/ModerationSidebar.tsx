'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';

import { MODERATION_NAV } from '@/data/moderation';
import { MODERATION_PATHS } from '@/lib/api/moderation-config';
import type { ModerationNavIcon } from '@/types/moderation';

import styles from './moderation.module.css';

function MenuIcon() {
  return (
    <svg viewBox="0 0 20 20" width="20" height="20" fill="none" aria-hidden="true">
      <path
        d="M3.333 15H16.667c.458 0 .833-.375.833-.833 0-.459-.375-.834-.833-.834H3.333c-.458 0-.833.375-.833.834 0 .458.375.833.833.833Zm0-4.167H16.667c.458 0 .833-.375.833-.833 0-.458-.375-.833-.833-.833H3.333c-.458 0-.833.375-.833.833 0 .458.375.833.833.833ZM2.5 5.833c0 .459.375.834.833.834H16.667c.458 0 .833-.375.833-.834 0-.458-.375-.833-.833-.833H3.333c-.458 0-.833.375-.833.833Z"
        fill="currentColor"
      />
    </svg>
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
  if (name === 'clock') {
    return (
      <svg viewBox="0 0 20 20" width="20" height="20" fill="none" aria-hidden="true">
        <path
          d="M18.333 10A8.333 8.333 0 1 1 1.667 10a8.333 8.333 0 0 1 16.666 0Z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M13.092 12.65 10.508 11.108c-.45-.266-.816-.908-.816-1.433V6.258"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (name === 'tick') {
    return (
      <svg viewBox="0 0 20 20" width="20" height="20" fill="none" aria-hidden="true">
        <path
          d="M10 18.333A8.333 8.333 0 1 0 10 1.667a8.333 8.333 0 0 0 0 16.666Z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="m6.458 10 2.359 2.358 4.725-4.716"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 20 20" width="20" height="20" fill="none" aria-hidden="true">
      <path
        d="M10 1.875 12.06 7.2l5.69.42-4.355 3.85 1.33 5.525L10 14.188 5.275 17l1.33-5.53L2.25 7.62l5.69-.42L10 1.875Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function isNavActive(
  pathname: string,
  href: string,
  from?: string | null,
): boolean {
  if (pathname === href) return true;

  if (pathname.startsWith('/review-submission')) {
    if (href === MODERATION_PATHS.approved && from === 'approved') return true;
    if (href === MODERATION_PATHS.pending && from !== 'approved') return true;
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
                  className={`${styles.navItem} ${active ? styles.navItemActive : ''}`}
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
