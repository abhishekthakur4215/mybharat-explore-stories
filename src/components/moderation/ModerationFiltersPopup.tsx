'use client';

import { useEffect, useId, useState } from 'react';

import { EMPTY_MODERATION_FILTERS } from '@/data/moderation';
import { countModerationFilterSelections } from '@/lib/filters/apply-moderation-filters';
import type { ModerationFiltersState } from '@/types/moderation';

import {
  FilterCalendarIcon,
  FilterChevronIcon,
} from '@/components/landing/journeys/JourneyFilterIcons';
import styles from '@/components/landing/journeys/journeys-filter.module.css';

type ModerationFiltersPopupProps = {
  open: boolean;
  appliedFilters: ModerationFiltersState;
  onClose: () => void;
  onApply: (filters: ModerationFiltersState) => void;
};

/**
 * Moderation filter popup — Date Range only.
 * Matches the Journeys (landing) filter panel UI for date range.
 */
export function ModerationFiltersPopup({
  open,
  appliedFilters,
  onClose,
  onApply,
}: ModerationFiltersPopupProps) {
  const titleId = useId();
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

    const html = document.documentElement;
    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflow = html.style.overflow;
    document.body.style.overflow = 'hidden';
    html.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousBodyOverflow;
      html.style.overflow = previousHtmlOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const dateCount = countModerationFilterSelections(draft);

  function handleCancel() {
    setDraft({
      ...EMPTY_MODERATION_FILTERS,
      dateFrom: appliedFilters.dateFrom,
      dateTo: appliedFilters.dateTo,
    });
    onClose();
  }

  function handleApply() {
    onApply({
      ...EMPTY_MODERATION_FILTERS,
      dateFrom: draft.dateFrom,
      dateTo: draft.dateTo,
    });
    onClose();
  }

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
          <h2 id={titleId} className={styles.title}>
            Filters
          </h2>
          <p className={styles.subtitle}>
            See results in your view based on the filters you select here.
          </p>
        </header>

        <div className={`${styles.body} ${styles.bodyDateOnly}`}>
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
                  <span className={styles.sidebarLabel}>Date Range</span>
                  {dateCount > 0 ? (
                    <span className={styles.countChip}>{dateCount}</span>
                  ) : null}
                </span>
              </span>
              <span className={styles.chevron}>
                <FilterChevronIcon />
              </span>
            </button>
          </nav>

          <div className={styles.panel}>
            <h3 className={styles.panelHeading}>Select date range</h3>
            <div className={styles.dateGrid}>
              <label className={styles.dateField}>
                <span className={styles.dateLabel}>From</span>
                <span className={styles.dateInputWrap}>
                  <input
                    type="date"
                    className={styles.dateInput}
                    value={draft.dateFrom}
                    max={draft.dateTo || undefined}
                    onChange={(event) =>
                      setDraft((prev) => ({
                        ...prev,
                        dateFrom: event.target.value,
                      }))
                    }
                  />
                  <span className={styles.dateInputIcon}>
                    <FilterCalendarIcon />
                  </span>
                </span>
              </label>
              <label className={styles.dateField}>
                <span className={styles.dateLabel}>To</span>
                <span className={styles.dateInputWrap}>
                  <input
                    type="date"
                    className={styles.dateInput}
                    value={draft.dateTo}
                    min={draft.dateFrom || undefined}
                    onChange={(event) =>
                      setDraft((prev) => ({
                        ...prev,
                        dateTo: event.target.value,
                      }))
                    }
                  />
                  <span className={styles.dateInputIcon}>
                    <FilterCalendarIcon />
                  </span>
                </span>
              </label>
            </div>
          </div>
        </div>

        <footer className={styles.footer}>
          <button
            type="button"
            className={styles.cancelBtn}
            onClick={handleCancel}
          >
            Cancel
          </button>
          <button
            type="button"
            className={styles.applyBtn}
            onClick={handleApply}
          >
            Apply filters
          </button>
        </footer>
      </div>
    </div>
  );
}
