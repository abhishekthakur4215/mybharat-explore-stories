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
        className={`${styles.main} ${withPageBg ? styles.mainWithPageBg : ''}`}
      >
        <div className={styles.inner}>
          {title ? (
            <header className={styles.header}>
              <h1 className={styles.title}>{title}</h1>
              {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
            </header>
          ) : null}
          {children}
        </div>
      </div>
    </div>
  );
}
