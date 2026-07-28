import Link from 'next/link';

import { SUCCESS_STORIES_HOME_HREF } from '@/constants/constants';
import type { DetailPageContent } from '@/types/detail';

import styles from './detail.module.css';

type DetailBreadcrumbProps = {
  content: DetailPageContent;
};

export function DetailBreadcrumb({ content }: DetailBreadcrumbProps) {
  return (
    <nav className={styles.breadcrumb} aria-label="Breadcrumb">
      <ol className={styles.breadcrumbList}>
        <li className={styles.breadcrumbItem}>
          <Link href={SUCCESS_STORIES_HOME_HREF} className={styles.breadcrumbLink}>
            Success Stories
          </Link>
          <span className={styles.breadcrumbSep} aria-hidden="true">
            /
          </span>
        </li>
        <li className={styles.breadcrumbItem}>
          <span className={styles.breadcrumbCurrent} aria-current="page">
            {content.title}
          </span>
        </li>
      </ol>
    </nav>
  );
}
