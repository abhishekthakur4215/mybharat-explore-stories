'use client';

import { useEffect, useId, useState } from 'react';

import { EMPTY_MODERATION_FILTERS } from '@/data/moderation';
import { countModerationFilterSelections } from '@/lib/filters/apply-moderation-filters';
import type { ModerationFiltersState } from '@/types/moderation';

import { ValidatedDateInput } from '@/components/admin/create/ValidatedDateInput';
import { FilterCalendarIcon } from '@/components/landing/journeys/JourneyFilterIcons';
import styles from '@/components/landing/journeys/journeys-filter.module.css';

type ModerationFiltersPopupProps = {
  open: boolean;
  appliedFilters: ModerationFiltersState;
  onClose: () => void;
  onApply: (filters: ModerationFiltersState) => void;
};

/**
 * Moderation filter popup — Date Range only for now.
 * Date fields use the same dd/mm/yyyy + calendar pattern as
 * Success Stories Management / ValidatedDateInput.
 */
export function ModerationFiltersPopup({
  open,
  appliedFilters,
  onClose,
  onApply,
}: ModerationFiltersPopupProps) {
  const titleId = useId();
  const fromId = useId();
  const toId = useId();
  const [draft, setDraft] = useState(appliedFilters);

  useEffect(() => {
    if (!open) return;
    setDraft({
      ...EMPTY_MODERATION_FILTERS,
      dateFrom: appliedFilters.dateFrom,
      dateTo: appliedFilters.dateTo,
    });
  }, [open, appliedFilters]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const dateCount = countModerationFilterSelections(draft);

  return (
    <div className={styles.overlay} role="presentation" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={styles.dialog}
        onClick={(event) => event.stopPropagation()}
      >
        <header className={styles.header}>
          <h2
            id={titleId}
            className={`ux4g-text ux4g-fs-20 ux4g-fw-semibold ux4g-lh-24 ${styles.title}`}
          >
            Filters
          </h2>
          <p
            className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.subtitle}`}
          >
            See results in your view based on the filters you select here.
          </p>
        </header>

        <div className={styles.body}>
          <nav className={styles.sidebar} aria-label="Filter sections">
            <button
              type="button"
              className={`${styles.sidebarItem} ${styles.sidebarItemActive}`}
              aria-current="true"
            >
              <span className={styles.sidebarItemMain}>
                <span className={styles.sidebarIcon}>
                  <FilterCalendarIcon />
                </span>
                <span className={styles.sidebarLabelRow}>
                  <span
                    className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.sidebarLabel}`}
                  >
                    Date Range
                  </span>
                  {dateCount > 0 ? (
                    <span className={styles.countChip}>{dateCount}</span>
                  ) : null}
                </span>
              </span>
            </button>
          </nav>

          <div className={styles.panel}>
            <h3
              className={`ux4g-text ux4g-fs-16 ux4g-fw-semibold ux4g-lh-24 ${styles.panelHeading}`}
            >
              Select date range
            </h3>
            <div className={styles.dateGrid}>
              <div className={styles.dateField}>
                <label
                  className={`ux4g-text ux4g-fs-12 ux4g-fw-medium ux4g-lh-16 ${styles.dateLabel}`}
                  htmlFor={fromId}
                >
                  From
                </label>
                <ValidatedDateInput
                  id={fromId}
                  className={styles.filterValidatedDate}
                  value={draft.dateFrom}
                  futureOnly={false}
                  maxDate={draft.dateTo || undefined}
                  calendarLabel="Open From calendar"
                  onChange={(value) =>
                    setDraft((prev) => ({
                      ...prev,
                      dateFrom: value,
                    }))
                  }
                />
              </div>
              <div className={styles.dateField}>
                <label
                  className={`ux4g-text ux4g-fs-12 ux4g-fw-medium ux4g-lh-16 ${styles.dateLabel}`}
                  htmlFor={toId}
                >
                  To
                </label>
                <ValidatedDateInput
                  id={toId}
                  className={styles.filterValidatedDate}
                  value={draft.dateTo}
                  futureOnly={false}
                  minDate={draft.dateFrom || undefined}
                  calendarLabel="Open To calendar"
                  onChange={(value) =>
                    setDraft((prev) => ({
                      ...prev,
                      dateTo: value,
                    }))
                  }
                />
              </div>
            </div>
          </div>
        </div>

        <footer className={styles.footer}>
          <button
            type="button"
            className={`ux4g-btn ux4g-btn-secondary ux4g-btn-md ${styles.cancelBtn}`}
            onClick={() => {
              setDraft({
                ...EMPTY_MODERATION_FILTERS,
                dateFrom: appliedFilters.dateFrom,
                dateTo: appliedFilters.dateTo,
              });
              onClose();
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            className={`ux4g-btn ux4g-btn-primary ux4g-btn-md ${styles.applyBtn}`}
            onClick={() => {
              onApply({
                ...EMPTY_MODERATION_FILTERS,
                dateFrom: draft.dateFrom,
                dateTo: draft.dateTo,
              });
              onClose();
            }}
          >
            Apply filters
          </button>
        </footer>
      </div>
    </div>
  );
}
