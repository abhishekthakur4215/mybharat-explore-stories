'use client';

import { useEffect, useId, useMemo, useState, type ReactNode } from 'react';

import {
  EMPTY_JOURNEY_FILTERS,
  JOURNEY_FILTER_CATEGORIES,
  JOURNEY_FILTER_DISTRICTS,
  JOURNEY_FILTER_SECTIONS,
  JOURNEY_FILTER_STATES,
  JOURNEY_FILTER_TAGS,
  countJourneyFilterSelections,
  type JourneyFilterSection,
  type JourneyFiltersState,
} from '@/data/journey-filters';

import {
  FilterCalendarIcon,
  FilterCategoryIcon,
  FilterChevronIcon,
  FilterMapIcon,
  FilterTagIcon,
} from './JourneyFilterIcons';
import { SearchIcon } from './JourneyTabIcons';
import styles from './journeys-filter.module.css';

const SECTION_ICONS: Record<
  JourneyFilterSection,
  (props: { className?: string }) => ReactNode
> = {
  state: FilterMapIcon,
  district: FilterMapIcon,
  category: FilterCategoryIcon,
  tags: FilterTagIcon,
  dateRange: FilterCalendarIcon,
};

const PANEL_COPY: Record<
  Exclude<JourneyFilterSection, 'dateRange'>,
  { heading: string; placeholder: string }
> = {
  state: { heading: 'Select state', placeholder: 'Search states...' },
  district: { heading: 'Select district', placeholder: 'Search districts...' },
  category: { heading: 'Select category', placeholder: 'Search categories...' },
  tags: { heading: 'Select tags', placeholder: 'Search tags...' },
};

type JourneysFilterPanelProps = {
  open: boolean;
  appliedFilters: JourneyFiltersState;
  onClose: () => void;
  onApply: (filters: JourneyFiltersState) => void;
};

function toggleValue(list: string[], value: string): string[] {
  return list.includes(value)
    ? list.filter((item) => item !== value)
    : [...list, value];
}

export function JourneysFilterPanel({
  open,
  appliedFilters,
  onClose,
  onApply,
}: JourneysFilterPanelProps) {
  const titleId = useId();
  const [activeSection, setActiveSection] =
    useState<JourneyFilterSection>('state');
  const [draft, setDraft] = useState<JourneyFiltersState>(appliedFilters);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!open) return;
    setDraft(appliedFilters);
    setActiveSection('state');
    setSearchQuery('');
  }, [open, appliedFilters]);

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  useEffect(() => {
    setSearchQuery('');
  }, [activeSection]);

  const counts = countJourneyFilterSelections(draft);

  const districtOptions = useMemo(() => {
    const states =
      draft.states.length > 0
        ? draft.states
        : (JOURNEY_FILTER_STATES as unknown as string[]);

    const options = states.flatMap(
      (state) => JOURNEY_FILTER_DISTRICTS[state] ?? [],
    );

    return Array.from(new Set(options)).sort((a, b) => a.localeCompare(b));
  }, [draft.states]);

  const listOptions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    let options: string[] = [];
    switch (activeSection) {
      case 'state':
        options = [...JOURNEY_FILTER_STATES];
        break;
      case 'district':
        options = districtOptions;
        break;
      case 'category':
        options = [...JOURNEY_FILTER_CATEGORIES];
        break;
      case 'tags':
        options = [...JOURNEY_FILTER_TAGS];
        break;
      default:
        options = [];
    }

    if (!query) return options;
    return options.filter((option) => option.toLowerCase().includes(query));
  }, [activeSection, districtOptions, searchQuery]);

  const selectedForSection = useMemo(() => {
    switch (activeSection) {
      case 'state':
        return draft.states;
      case 'district':
        return draft.districts;
      case 'category':
        return draft.categories;
      case 'tags':
        return draft.tags;
      default:
        return [];
    }
  }, [activeSection, draft]);

  if (!open) return null;

  const toggleOption = (value: string) => {
    setDraft((prev) => {
      switch (activeSection) {
        case 'state':
          return { ...prev, states: toggleValue(prev.states, value) };
        case 'district':
          return { ...prev, districts: toggleValue(prev.districts, value) };
        case 'category':
          return { ...prev, categories: toggleValue(prev.categories, value) };
        case 'tags':
          return { ...prev, tags: toggleValue(prev.tags, value) };
        default:
          return prev;
      }
    });
  };

  const handleCancel = () => {
    setDraft(appliedFilters);
    onClose();
  };

  const handleApply = () => {
    onApply(draft);
    onClose();
  };

  const panelCopy =
    activeSection === 'dateRange' ? null : PANEL_COPY[activeSection];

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

        <div className={styles.body}>
          <nav className={styles.sidebar} aria-label="Filter sections">
            {JOURNEY_FILTER_SECTIONS.map((section) => {
              const Icon = SECTION_ICONS[section.key];
              const isActive = activeSection === section.key;
              const count = counts[section.key];

              return (
                <button
                  key={section.key}
                  type="button"
                  className={`${styles.sidebarItem} ${isActive ? styles.sidebarItemActive : ''}`}
                  aria-current={isActive ? 'true' : undefined}
                  onClick={() => setActiveSection(section.key)}
                >
                  <span className={styles.sidebarItemMain}>
                    <span className={styles.sidebarIcon}>
                      <Icon />
                    </span>
                    <span className={styles.sidebarLabelRow}>
                      <span className={styles.sidebarLabel}>{section.label}</span>
                      {count > 0 ? (
                        <span className={styles.countChip}>{count}</span>
                      ) : null}
                    </span>
                  </span>
                  <span className={styles.chevron}>
                    <FilterChevronIcon />
                  </span>
                </button>
              );
            })}
          </nav>

          <div className={styles.panel}>
            {activeSection === 'dateRange' ? (
              <>
                <h3 className={styles.panelHeading}>Select date range</h3>
                <div className={styles.dateGrid}>
                  <label className={styles.dateField}>
                    <span className={styles.dateLabel}>From</span>
                    <span className={styles.dateInputWrap}>
                      <input
                        type="date"
                        className={styles.dateInput}
                        value={draft.dateFrom}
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
              </>
            ) : (
              <>
                <div>
                  <h3 className={styles.panelHeading}>{panelCopy?.heading}</h3>
                  <div className={styles.searchField}>
                    <SearchIcon />
                    <input
                      type="search"
                      className={styles.searchInput}
                      placeholder={panelCopy?.placeholder}
                      value={searchQuery}
                      onChange={(event) => setSearchQuery(event.target.value)}
                      aria-label={panelCopy?.placeholder}
                    />
                  </div>
                </div>

                <div className={styles.optionsList} role="listbox" aria-multiselectable="true">
                  {listOptions.length === 0 ? (
                    <p className={styles.emptyOptions}>No matches found.</p>
                  ) : (
                    listOptions.map((option) => {
                      const checked = selectedForSection.includes(option);
                      return (
                        <button
                          key={option}
                          type="button"
                          role="option"
                          aria-selected={checked}
                          className={styles.optionRow}
                          onClick={() => toggleOption(option)}
                        >
                          <span
                            className={`${styles.checkbox} ${checked ? styles.checkboxChecked : ''}`}
                            aria-hidden="true"
                          />
                          <span className={styles.optionLabel}>{option}</span>
                        </button>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        <footer className={styles.footer}>
          <button type="button" className={styles.cancelBtn} onClick={handleCancel}>
            Cancel
          </button>
          <button type="button" className={styles.applyBtn} onClick={handleApply}>
            Apply filters
          </button>
        </footer>
      </div>
    </div>
  );
}
