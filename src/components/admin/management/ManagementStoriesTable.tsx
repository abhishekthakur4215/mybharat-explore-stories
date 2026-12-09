'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';

import type { AdminStoryRow } from '@/data/admin-stories';
import {
  adminContentTypeToQueryParam,
  buildMyStoriesManagementHref,
} from '@/lib/admin/my-stories-type';
import { buildAdminStoryViewHref } from '@/lib/mappers/article-to-admin-row';
import { stripHtml } from '@/lib/mappers/blog-to-story';
import { markReturnParent } from '@/lib/navigation/return-nav';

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
  onEditRow?: (row: AdminStoryRow) => void;
};

function TruncatedCell({
  value,
  className,
}: {
  value: string;
  className?: string;
}) {
  const decoded = stripHtml(value);
  const text = decoded || '—';
  const textRef = useRef<HTMLSpanElement>(null);
  const [tip, setTip] = useState<{
    top: number;
    left: number;
    placeBelow: boolean;
  } | null>(null);

  const hideTip = useCallback(() => setTip(null), []);

  const showTip = useCallback(() => {
    const el = textRef.current;
    if (!el) return;
    if (el.scrollWidth <= el.clientWidth + 1) return;

    const rect = el.getBoundingClientRect();
    const maxWidth = Math.min(260, window.innerWidth * 0.48);
    let left = rect.left;
    if (left + maxWidth > window.innerWidth - 8) {
      left = Math.max(8, window.innerWidth - maxWidth - 8);
    }

    const placeBelow = rect.top < 56;
    setTip({
      top: placeBelow ? rect.bottom + 8 : rect.top - 8,
      left,
      placeBelow,
    });
  }, []);

  useEffect(() => {
    if (!tip) return;
    window.addEventListener('scroll', hideTip, true);
    window.addEventListener('resize', hideTip);
    return () => {
      window.removeEventListener('scroll', hideTip, true);
      window.removeEventListener('resize', hideTip);
    };
  }, [tip, hideTip]);

  return (
    <>
      <span
        className={styles.cellTooltip}
        onMouseEnter={showTip}
        onMouseLeave={hideTip}
        onFocus={showTip}
        onBlur={hideTip}
      >
        <span ref={textRef} className={className ?? styles.cellText}>
          {text}
        </span>
      </span>
      {tip
        ? createPortal(
            <span
              className={`${styles.cellTooltipBubble}${
                tip.placeBelow ? ` ${styles.cellTooltipBubbleBelow}` : ''
              }`}
              style={{ top: tip.top, left: tip.left }}
              role="tooltip"
            >
              {text}
            </span>,
            document.body,
          )
        : null}
    </>
  );
}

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
  onEditRow,
}: ManagementStoriesTableProps) {
  const visiblePages = getVisiblePages(safePage, totalPages);

  // First load (no rows) uses the in-table "Loading stories…" row; while
  // re-fetching with rows already visible (e.g. a filter change), show a
  // non-blocking overlay so the user sees results are updating.
  const showOverlay = loading && rows.length > 0;

  return (
    <section
      className={`ux4g-card ux4g-bg-neutral-elevated ${styles.tableCard}`}
      aria-labelledby={titleId}
    >
      <div className={styles.tableViewport}>
        {showOverlay ? (
          <div className={styles.tableLoadingOverlay} role="status" aria-live="polite">
            <span className={styles.tableLoadingSpinner} aria-hidden="true" />
            <span className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.tableLoadingText}`}>
              Updating…
            </span>
          </div>
        ) : null}
        <div
          className={`ux4g-table-responsive ${styles.tableScroll} ${
            showOverlay ? styles.tableScrollLoading : ''
          }`}
          aria-busy={showOverlay || undefined}
        >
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
                  colSpan={9}
                  className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.emptyState}`}
                >
                  Loading stories…
                </td>
              </tr>
            ) : error && rows.length === 0 ? (
              <tr>
                <td
                  colSpan={9}
                  className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.emptyState}`}
                  role="alert"
                >
                  {error}
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td
                  colSpan={9}
                  className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.emptyState}`}
                >
                  No stories match the selected filters.
                </td>
              </tr>
            ) : (
              rows.map((row, index) => {
                const viewHref = buildAdminStoryViewHref(row);
                const typeParam =
                  row.type === 'Media'
                    ? row.mediaType === 'video_gallery'
                      ? 'video'
                      : 'image-gallery'
                    : adminContentTypeToQueryParam(row.type);
                const parentHref = buildMyStoriesManagementHref(typeParam);
                const markParentReturn = () => markReturnParent(parentHref);
                const srNo = (safePage - 1) * pageSize + index + 1;
                return (
                  <tr key={row.id}>
                    <td
                      className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.srNo}`}
                    >
                      {srNo}
                    </td>
                    <td>
                      <TruncatedCell
                        value={row.title}
                        className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.storyTitle}`}
                      />
                    </td>
                    <td className="ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20">
                      <TruncatedCell
                        value={
                          row.type === 'Reel'
                            ? 'Reels'
                            : row.type === 'Media'
                              ? row.mediaType === 'video_gallery'
                                ? 'Video'
                                : 'Image Gallery'
                              : row.type
                        }
                      />
                    </td>
                    <td className="ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20">
                      <TruncatedCell value={row.category} />
                    </td>
                    <td
                      className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.dateCell}`}
                    >
                      <span className={styles.dateText}>
                        {row.dateCreated.trim() ? row.dateCreated : '—'}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`ux4g-tag-tonal-neutral ${styles.statusChip}`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20">
                      {row.status === 'Published' ? row.views : '—'}
                    </td>
                    <td className="ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20">
                      {row.status === 'Published' ? row.likes : '—'}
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
                              onClick={markParentReturn}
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
                        row.type === 'Blog' ||
                        row.type === 'Podcast' ||
                        row.type === 'Reel' ||
                        row.type === 'Media' ? (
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

                        {row.type === 'Podcast' ? null : canEditStoryRow(row) ? (
                          <span className={styles.tooltipWrapper} data-tooltip="Edit">
                            <Link
                              href={storyEditHref(row) ?? '#'}
                              prefetch={false}
                              className="ux4g-icon-btn ux4g-icon-btn-outline-primary ux4g-icon-btn-sm"
                              aria-label={`Edit ${row.title}`}
                              onClick={() => {
                                onEditRow?.(row);
                                markParentReturn();
                              }}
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
                              row.type === 'Blog' ||
                              row.type === 'Reel' ||
                              row.type === 'Media'
                                ? `Edit ${row.title} (available for Draft)`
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
      </div>

      {rows.length > 0 ? (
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
      ) : null}
    </section>
  );
}
