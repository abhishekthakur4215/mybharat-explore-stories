'use client';

import { useEffect, useId, useState } from 'react';

import { ValidatedDateInput } from '@/components/admin/create/ValidatedDateInput';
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
 * Matches the Journeys (landing) filter panel UI for date range,
 * with the same custom calendar as management / create forms.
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
              <div className={styles.dateField}>
                <span className={styles.dateLabel} id={`${fromId}-label`}>
                  From
                </span>
                <ValidatedDateInput
                  id={fromId}
                  value={draft.dateFrom}
                  futureOnly={false}
                  maxDate={draft.dateTo || undefined}
                  placement="top"
                  calendarLabel="Open From calendar"
                  className={styles.filterValidatedDate}
                  onChange={(value) =>
                    setDraft((prev) => ({
                      ...prev,
                      dateFrom: value,
                    }))
                  }
                />
              </div>
              <div className={styles.dateField}>
                <span className={styles.dateLabel} id={`${toId}-label`}>
                  To
                </span>
                <ValidatedDateInput
                  id={toId}
                  value={draft.dateTo}
                  futureOnly={false}
                  minDate={draft.dateFrom || undefined}
                  placement="top"
                  calendarLabel="Open To calendar"
                  className={styles.filterValidatedDate}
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
