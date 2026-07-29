import type { ReactNode } from 'react';

import { ModerationSidebar } from './ModerationSidebar';
import styles from './moderation.module.css';

type ModerationShellProps = {
  title?: string;
  subtitle?: string;
  children: ReactNode;
  /** Decorative page-bg.png at top-right (review detail). */
  withPageBg?: boolean;
};

export function ModerationShell({
  title,
  subtitle,
  children,
  withPageBg = false,
}: ModerationShellProps) {
  return (
    <div className={styles.layout}>
      <ModerationSidebar />
      <div
        className={`ux4g-container-fluid ${styles.main} ${withPageBg ? styles.mainWithPageBg : ''}`}
      >
        <div className={`ux4g-container-fluid ${styles.inner}`}>
          {title ? (
            <header className={styles.header}>
              <h1
                className={`ux4g-text ux4g-fs-28 ux4g-fw-semibold ux4g-lh-32 ${styles.title}`}
              >
                {title}
              </h1>
              {subtitle ? (
                <p
                  className={`ux4g-text ux4g-fs-16 ux4g-fw-regular ux4g-lh-24 ${styles.subtitle}`}
                >
                  {subtitle}
                </p>
              ) : null}
            </header>
          ) : null}
          {children}
        </div>
      </div>
    </div>
  );
}
