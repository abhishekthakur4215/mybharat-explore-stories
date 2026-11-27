import styles from './journeys.module.css';

/** Default "Showing" options (Blog / Article / Podcasts tabs). */
export const DEFAULT_PAGE_SIZE_OPTIONS: readonly number[] = [2, 4, 10, 20];

type JourneysPaginationProps = {
  currentPage: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  /** More catalog pages exist but are not loaded yet (Journeys › Podcasts). */
  hasMore?: boolean;
  /** "Showing" dropdown values; defaults to 2 / 4 / 10 / 20. */
  pageSizeOptions?: readonly number[];
};

/** Figma-style window: 1 2 3 4 5 6 … N (or surrounding current when deeper). */
function getVisiblePages(current: number, total: number): (number | 'ellipsis')[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, index) => index + 1);
  }

  if (current <= 4) {
    return [1, 2, 3, 4, 5, 6, 'ellipsis', total];
  }

  if (current >= total - 3) {
    return [1, 'ellipsis', total - 5, total - 4, total - 3, total - 2, total - 1, total];
  }

  return [1, 'ellipsis', current - 1, current, current + 1, 'ellipsis', total];
}

function ChevronLeftIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true">
      <path
        d="M10 3.5 5.5 8 10 12.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ChevronRightIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true">
      <path
        d="M6 3.5 10.5 8 6 12.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function JourneysPagination({
  currentPage,
  totalItems,
  pageSize,
  onPageChange,
  onPageSizeChange,
  hasMore = false,
  pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
}: JourneysPaginationProps) {
  const loadedPages = Math.max(1, Math.ceil(totalItems / pageSize) || 1);
  const totalPages = hasMore ? loadedPages + 1 : loadedPages;
  const visiblePages = getVisiblePages(currentPage, totalPages);
  const itemsLabel = totalItems.toLocaleString('en-IN');

  return (
    <div className={styles.paginationWrapper}>
      <div className={styles.paginationInner}>
        <div className={styles.paginationControls}>
          <button
            type="button"
            className={`${styles.pageBtn} ${styles.pageNavBtn}`}
            onClick={() => onPageChange(currentPage - 1)}
            disabled={currentPage === 1}
            aria-label="Previous page"
          >
            <ChevronLeftIcon />
          </button>

          {visiblePages.map((page, index) =>
            page === 'ellipsis' ? (
              <span key={`ellipsis-${index}`} className={styles.pageEllipsis} aria-hidden="true">
                …
              </span>
            ) : (
              <button
                key={page}
                type="button"
                className={`${styles.pageBtn} ${page === currentPage ? styles.pageBtnActive : ''}`}
                onClick={() => onPageChange(page)}
                aria-label={`Page ${page}`}
                aria-current={page === currentPage ? 'page' : undefined}
              >
                {page}
              </button>
            ),
          )}

          <button
            type="button"
            className={`${styles.pageBtn} ${styles.pageNavBtn}`}
            onClick={() => onPageChange(currentPage + 1)}
            disabled={currentPage === totalPages}
            aria-label="Next page"
          >
            <ChevronRightIcon />
          </button>
        </div>

        <div className={styles.paginationMeta}>
          <span className={styles.pageMetaText}>Showing</span>
          <label className={styles.pageSizeLabel} htmlFor="journeys-page-size">
            <span className={styles.visuallyHidden}>Items per page</span>
            <select
              id="journeys-page-size"
              className={styles.pageSizeSelect}
              value={pageSize}
              onChange={(event) => onPageSizeChange(Number(event.target.value))}
            >
              {pageSizeOptions.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
          <span className={styles.pageMetaText}>
            of {itemsLabel}
            {hasMore ? '+' : ''} items
          </span>
        </div>
      </div>
    </div>
  );
}
