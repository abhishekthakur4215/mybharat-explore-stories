import Link from 'next/link';

import { SUCCESS_STORIES_HOME_HREF } from '@/constants/constants';
import type { DetailPageContent } from '@/types/detail';

import styles from './detail.module.css';

type DetailBreadcrumbProps = {
  content: DetailPageContent;
};

export function DetailBreadcrumb({ content }: DetailBreadcrumbProps) {
  return (
    <nav className={`ux4g-breadcrumb ux4g-breadcrumb-icon ${styles.breadcrumb}`} aria-label="Breadcrumb">
      <ol className={`ux4g-breadcrumb-list ux4g-d-flex ux4g-ai-center ux4g-flex-wrap ${styles.breadcrumbList}`}>
        <li className={`ux4g-breadcrumb-item ux4g-d-flex ux4g-ai-center ${styles.breadcrumbItem}`}>
          <Link href={SUCCESS_STORIES_HOME_HREF} className={`ux4g-breadcrumb-link ${styles.breadcrumbLink}`}>
            Success Stories
          </Link>
        </li>
        <li aria-current="page" className={`ux4g-breadcrumb-item active ${styles.breadcrumbItem}`}>
          <span className={styles.breadcrumbCurrent}>
            {content.title}
          </span>
        </li>
      </ol>
    </nav>
  );
}
