'use client';

import { ReturnNavLink } from '@/components/navigation/ReturnNavLink';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

import { SUCCESS_STORIES_HOME_HREF } from '@/constants/constants';
import { buildMyStoriesManagementHref } from '@/lib/admin/my-stories-type';
import type { DetailPageContent } from '@/types/detail';

import styles from './detail.module.css';

type DetailBreadcrumbProps = {
  content: Pick<DetailPageContent, 'title'>;
};

type Crumb = {
  href?: string;
  label: string;
  current?: boolean;
};

function resolveCrumbs(
  from: string | null,
  title: string,
  type: string | null = null,
): Crumb[] {
  if (from === 'management') {
    return [
      { href: SUCCESS_STORIES_HOME_HREF, label: 'Success Stories' },
      {
        href: buildMyStoriesManagementHref(type),
        label: 'My Stories',
      },
      { label: title, current: true },
    ];
  }

  return [
    { href: SUCCESS_STORIES_HOME_HREF, label: 'Success Stories' },
    { label: title, current: true },
  ];
}

function DetailBreadcrumbNav({ crumbs }: { crumbs: Crumb[] }) {
  return (
    <nav
      className={`ux4g-breadcrumb ux4g-breadcrumb-icon ${styles.breadcrumb}`}
      aria-label="Breadcrumb"
    >
      <ol
        className={`ux4g-breadcrumb-list ux4g-d-flex ux4g-ai-center ux4g-flex-wrap ${styles.breadcrumbList}`}
      >
        {crumbs.map((crumb) => (
          <li
            key={`${crumb.label}-${crumb.current ? 'current' : crumb.href}`}
            aria-current={crumb.current ? 'page' : undefined}
            className={`ux4g-breadcrumb-item${crumb.current ? ' active' : ''} ux4g-d-flex ux4g-ai-center ${styles.breadcrumbItem}`}
          >
            {crumb.current || !crumb.href ? (
              <span className={styles.breadcrumbCurrent} title={crumb.label}>
                {crumb.label}
              </span>
            ) : (
              <ReturnNavLink
                href={crumb.href}
                className={`ux4g-breadcrumb-link ${styles.breadcrumbLink}`}
              >
                {crumb.label}
              </ReturnNavLink>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

function DetailBreadcrumbInner({ content }: DetailBreadcrumbProps) {
  const searchParams = useSearchParams();
  const crumbs = resolveCrumbs(
    searchParams.get('from'),
    content.title,
    searchParams.get('type'),
  );
  return <DetailBreadcrumbNav crumbs={crumbs} />;
}

export function DetailBreadcrumb({ content }: DetailBreadcrumbProps) {
  return (
    <Suspense
      fallback={
        <DetailBreadcrumbNav crumbs={resolveCrumbs(null, content.title)} />
      }
    >
      <DetailBreadcrumbInner content={content} />
    </Suspense>
  );
}
