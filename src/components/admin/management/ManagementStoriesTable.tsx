'use client';

import Link from 'next/link';

import type { AdminStoryRow } from '@/data/admin-stories';
import { buildAdminStoryViewHref } from '@/lib/mappers/article-to-admin-row';

import {
  canEditStoryRow,
  getVisiblePages,
  PAGE_SIZE_OPTIONS,
  storyEditHref,
} from './management-helpers';
import {
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  DuplicateIcon,
  EditIcon,
  ViewIcon,
} from './AdminIcons';
import styles from './admin-management.module.css';

export type ManagementStoriesTableProps = {
  titleId: string;
  rows: AdminStoryRow[];
  loading: boolean;
  error: string | null;
  safePage: number;
  totalPages: number;
  pageSize: number;
  totalItems: number;
  duplicatingId: string | null;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  onDuplicate: (row: AdminStoryRow) => void;
};

export function ManagementStoriesTable({
  titleId,
  rows,
  loading,
  error,
  safePage,
  totalPages,
  pageSize,
  totalItems,
  duplicatingId,
  onPageChange,
  onPageSizeChange,
  onDuplicate,
}: ManagementStoriesTableProps) {
  const visiblePages = getVisiblePages(safePage, totalPages);

  return (
    <section
      className={`ux4g-card ux4g-bg-neutral-elevated ${styles.tableCard}`}
      aria-labelledby={titleId}
    >
      <div className={`ux4g-table-responsive ${styles.tableScroll}`}>
        <table className={`ux4g-table ${styles.table}`}>
          <caption className={styles.visuallyHidden}>
            Success stories list
          </caption>
          <thead>
            <tr>
              <th scope="col" className={styles.thSrNo}>
                <span
                  className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.thLabel}`}
                >
                  SR No.
                </span>
              </th>
              <th scope="col" className={styles.thTitle}>
                <span
                  className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.thLabel}`}
                >
                  Story Title
                </span>
              </th>
              <th scope="col" className={styles.thType}>
                <span
                  className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.thLabel}`}
                >
                  Type
                </span>
              </th>
              <th scope="col" className={styles.thCategory}>
                <span
                  className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.thLabel}`}
                >
                  Category
                </span>
              </th>
              <th scope="col" className={styles.thCreatedBy}>
                <span
                  className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.thLabel}`}
                >
                  Created By
                </span>
              </th>
              <th scope="col" className={styles.thDate}>
                <span
                  className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.thLabel}`}
                >
                  Date Created
                </span>
              </th>
              <th scope="col" className={styles.thStatus}>
                <span
                  className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.thLabel}`}
                >
                  Status
                </span>
              </th>
              <th scope="col" className={styles.thViews}>
                <span
                  className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.thLabel}`}
                >
                  Views
                </span>
              </th>
              <th scope="col" className={styles.thLikes}>
                <span
                  className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.thLabel}`}
                >
                  Likes
                </span>
              </th>
              <th
                scope="col"
                className={`${styles.thActions} ${styles.colActions}`}
              >
                <span
                  className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.thLabel}`}
                >
                  Actions
                </span>
              </th>
            </tr>
          </thead>
          <tbody>
            {loading && rows.length === 0 ? (
              <tr>
                <td
                  colSpan={10}
                  className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.emptyState}`}
                >
                  Loading stories…
                </td>
              </tr>
            ) : error && rows.length === 0 ? (
              <tr>
                <td
                  colSpan={10}
                  className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.emptyState}`}
                  role="alert"
                >
                  {error}
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td
                  colSpan={10}
                  className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.emptyState}`}
                >
                  No stories match the selected filters.
                </td>
              </tr>
            ) : (
              rows.map((row, index) => {
                const viewHref = buildAdminStoryViewHref(row);
                const srNo = (safePage - 1) * pageSize + index + 1;
                return (
                  <tr key={row.id}>
                    <td
                      className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.srNo}`}
                    >
                      {srNo}
                    </td>
                    <td>
                      <span
                        className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.storyTitle}`}
                      >
                        {row.title}
                      </span>
                    </td>
                    <td className="ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20">
                      {row.type}
                    </td>
                    <td className="ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20">
                      {row.category}
                    </td>
                    <td className="ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20">
                      {row.createdBy}
                    </td>
                    <td className="ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20">
                      {row.dateCreated}
                    </td>
                    <td>
                      <span
                        className={`ux4g-tag-tonal-neutral ${styles.statusChip}`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20">
                      {row.views}
                    </td>
                    <td className="ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20">
                      {row.likes}
                    </td>
                    <td className={styles.colActions}>
                      <div className={styles.actions}>
                        {viewHref ? (
                          <span className={styles.tooltipWrapper} data-tooltip="View">
                            <Link
                              href={viewHref}
                              prefetch={false}
                              className="ux4g-icon-btn ux4g-icon-btn-outline-primary ux4g-icon-btn-sm"
                              aria-label={`View ${row.title}`}
                            >
                              <ViewIcon />
                            </Link>
                          </span>
                        ) : (
                          <button
                            type="button"
                            className="ux4g-icon-btn ux4g-icon-btn-outline-primary ux4g-icon-btn-sm"
                            aria-label={`View ${row.title} (unavailable)`}
                            disabled
                          >
                            <ViewIcon />
                          </button>
                        )}

                        {row.type === 'Article' ||
                        row.type === 'Written Story' ? (
                          <span
                            className={styles.tooltipWrapper}
                            data-tooltip={duplicatingId === row.id ? 'Duplicating...' : 'Duplicate'}
                          >
                            <button
                              type="button"
                              className="ux4g-icon-btn ux4g-icon-btn-outline-primary ux4g-icon-btn-sm"
                              aria-label={
                                duplicatingId === row.id
                                  ? `Duplicating ${row.title}`
                                  : `Duplicate ${row.title}`
                              }
                              disabled={duplicatingId === row.id}
                              onClick={() => {
                                onDuplicate(row);
                              }}
                            >
                              <DuplicateIcon />
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            className="ux4g-icon-btn ux4g-icon-btn-outline-primary ux4g-icon-btn-sm"
                            aria-label={`Duplicate ${row.title} (not available)`}
                            disabled
                          >
                            <DuplicateIcon />
                          </button>
                        )}

                        {canEditStoryRow(row) ? (
                          <span className={styles.tooltipWrapper} data-tooltip="Edit">
                            <Link
                              href={storyEditHref(row) ?? '#'}
                              prefetch={false}
                              className="ux4g-icon-btn ux4g-icon-btn-outline-primary ux4g-icon-btn-sm"
                              aria-label={`Edit ${row.title}`}
                            >
                              <EditIcon />
                            </Link>
                          </span>
                        ) : (
                          <button
                            type="button"
                            className="ux4g-icon-btn ux4g-icon-btn-outline-primary ux4g-icon-btn-sm"
                            aria-label={
                              row.type === 'Article' ||
                              row.type === 'Written Story'
                                ? `Edit ${row.title} (available for Pending or Draft only)`
                                : `Edit ${row.title} (not available)`
                            }
                            disabled
                          >
                            <EditIcon />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <nav
        className={`ux4g-pagination-wrapper ${styles.paginationWrapper}`}
        aria-label="Stories pagination"
      >
        <div className={styles.paginationInner}>
          <div className={`ux4g-pagination ${styles.paginationControls}`}>
            <button
              type="button"
              className="ux4g-page-nav"
              onClick={() => onPageChange(Math.max(1, safePage - 1))}
              disabled={safePage === 1}
              aria-label="Previous page"
            >
              <ChevronLeftIcon />
            </button>

            {visiblePages.map((page, index) =>
              page === 'ellipsis' ? (
                <span
                  key={`ellipsis-${index}`}
                  className={`ux4g-page-number-more ${styles.pageEllipsis}`}
                  aria-hidden="true"
                >
                  …
                </span>
              ) : (
                <button
                  key={page}
                  type="button"
                  className={`ux4g-page-number ${
                    page === safePage ? 'active' : ''
                  }`}
                  onClick={() => onPageChange(page)}
                  aria-label={`Page ${page}`}
                  aria-current={page === safePage ? 'page' : undefined}
                >
                  {page}
                </button>
              ),
            )}

            <button
              type="button"
              className="ux4g-page-nav"
              onClick={() =>
                onPageChange(Math.min(totalPages, safePage + 1))
              }
              disabled={safePage === totalPages}
              aria-label="Next page"
            >
              <ChevronRightIcon />
            </button>
          </div>

          <div className={`ux4g-page-size ${styles.paginationMeta}`}>
            <span className="ux4g-text ux4g-fs-12 ux4g-lh-16">Showing</span>
            <div className="ux4g-page-size-select-wrapper has-value">
              <label
                htmlFor="admin-stories-page-size"
                className={styles.visuallyHidden}
              >
                Items per page
              </label>
              <select
                id="admin-stories-page-size"
                value={pageSize}
                onChange={(event) => {
                  onPageSizeChange(Number(event.target.value));
                }}
              >
                {PAGE_SIZE_OPTIONS.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
              <ChevronDownIcon
                className={styles.pageSizeChevron}
                aria-hidden="true"
              />
            </div>
            <span className="ux4g-text ux4g-fs-12 ux4g-lh-16">
              of {totalItems.toLocaleString('en-IN')} items
            </span>
          </div>
        </div>
      </nav>
    </section>
  );
}
