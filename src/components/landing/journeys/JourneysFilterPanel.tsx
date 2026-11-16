'use client';

import { useEffect, useId, useMemo, useState, type ReactNode } from 'react';

import {
  JOURNEY_FILTER_CATEGORIES,
  JOURNEY_FILTER_SECTIONS,
  SHOW_JOURNEY_FILTER_TAGS,
  countJourneyFilterSelections,
  type JourneyFilterSection,
  type JourneyFiltersState,
} from '@/data/journey-filters';
import {
  getWrittenStoryCategoryTagsMap,
  listWrittenStoryTagsForCategories,
} from '@/lib/api/written-story-categories';
import {
  fetchMasterDistrictsForStates,
  fetchMasterStates,
  formatMasterName,
  type MasterState,
} from '@/lib/api/states-districts';
import {
  listWrittenStoryCategories,
  EMPTY_WRITTEN_STORY_CATEGORY_TAGS,
  type WrittenStoryCategoryTagsMap,
} from '@/data/written-story-form';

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
  // Posted dates can't be in the future — cap the native date pickers at today.
  const today = useMemo(() => {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${now.getFullYear()}-${month}-${day}`;
  }, []);

  const [states, setStates] = useState<MasterState[]>([]);
  const [statesLoading, setStatesLoading] = useState(false);
  const [statesError, setStatesError] = useState<string | null>(null);

  const [districtNames, setDistrictNames] = useState<string[]>([]);
  const [districtsLoading, setDistrictsLoading] = useState(false);
  const [districtsError, setDistrictsError] = useState<string | null>(null);

  const [categoryOptions, setCategoryOptions] = useState<string[]>([
    ...JOURNEY_FILTER_CATEGORIES,
  ]);
  const [categoryTagsMap, setCategoryTagsMap] =
    useState<WrittenStoryCategoryTagsMap>(EMPTY_WRITTEN_STORY_CATEGORY_TAGS);

  useEffect(() => {
    if (!open) return;
    setDraft(appliedFilters);
    setActiveSection('state');
    setSearchQuery('');
  }, [open, appliedFilters]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    void getWrittenStoryCategoryTagsMap().then((map) => {
      if (cancelled) return;
      const categories = listWrittenStoryCategories(map);
      if (categories.length > 0) {
        setCategoryOptions(categories);
        setCategoryTagsMap(map);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [open]);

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

    /** Keep wheel/trackpad scroll inside filter list — do not scroll the page behind. */
    const onWheel = (event: WheelEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) {
        event.preventDefault();
        return;
      }

      const scrollRoot = target.closest('[data-filter-scroll]');
      if (scrollRoot instanceof HTMLElement) {
        scrollRoot.scrollTop += event.deltaY;
        event.preventDefault();
        return;
      }

      event.preventDefault();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      document.body.style.overflow = previousBodyOverflow;
      html.style.overflow = previousHtmlOverflow;
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('wheel', onWheel);
    };
  }, [open, onClose]);

  useEffect(() => {
    setSearchQuery('');
  }, [activeSection]);

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    setStatesLoading(true);
    setStatesError(null);

    fetchMasterStates()
      .then((data) => {
        if (cancelled) return;
        setStates(data);
      })
      .catch(() => {
        if (cancelled) return;
        setStates([]);
        setStatesError('Unable to load states. Please try again.');
      })
      .finally(() => {
        if (!cancelled) setStatesLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open]);

  const stateNameToId = useMemo(() => {
    const map = new Map<string, number>();
    for (const state of states) {
      map.set(formatMasterName(state.name).toLowerCase(), state.id);
      map.set(state.name.toLowerCase(), state.id);
    }
    return map;
  }, [states]);

  const stateDisplayNames = useMemo(
    () =>
      states
        .map((state) => formatMasterName(state.name))
        .sort((a, b) => a.localeCompare(b)),
    [states],
  );

  const selectedStateIds = useMemo(() => {
    return draft.states
      .map((name) => stateNameToId.get(name.toLowerCase()))
      .filter((id): id is number => typeof id === 'number');
  }, [draft.states, stateNameToId]);

  const selectedStateIdsKey = selectedStateIds.join(',');

  useEffect(() => {
    if (!open) return;
    // Districts depend on selected states — load when District is open or states change.
    if (activeSection !== 'district' && draft.states.length === 0) {
      return;
    }
    if (!selectedStateIdsKey) {
      setDistrictNames([]);
      setDistrictsError(null);
      setDistrictsLoading(false);
      return;
    }

    const stateIds = selectedStateIdsKey
      .split(',')
      .map(Number)
      .filter(Number.isFinite);

    let cancelled = false;
    setDistrictsLoading(true);
    setDistrictsError(null);

    fetchMasterDistrictsForStates(stateIds)
      .then((data) => {
        if (cancelled) return;
        const names = Array.from(
          new Set(data.map((district) => formatMasterName(district.name))),
        ).sort((a, b) => a.localeCompare(b));
        setDistrictNames(names);
        setDraft((prev) => ({
          ...prev,
          districts: prev.districts.filter((name) => names.includes(name)),
        }));
      })
      .catch(() => {
        if (cancelled) return;
        setDistrictNames([]);
        setDistrictsError('Unable to load districts. Please try again.');
      })
      .finally(() => {
        if (!cancelled) setDistrictsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, activeSection, draft.states.length, selectedStateIdsKey]);

  const counts = countJourneyFilterSelections(draft);

  const tagOptions = useMemo(
    () => listWrittenStoryTagsForCategories(categoryTagsMap, draft.categories),
    [categoryTagsMap, draft.categories],
  );

  const listOptions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    let options: string[] = [];
    switch (activeSection) {
      case 'state':
        options = stateDisplayNames;
        break;
      case 'district':
        options = districtNames;
        break;
      case 'category':
        options = categoryOptions;
        break;
      case 'tags':
        options = tagOptions;
        break;
      default:
        options = [];
    }

    if (!query) return options;
    return options.filter((option) => option.toLowerCase().includes(query));
  }, [
    activeSection,
    categoryOptions,
    districtNames,
    searchQuery,
    stateDisplayNames,
    tagOptions,
  ]);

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
        case 'state': {
          const nextStates = toggleValue(prev.states, value);
          // Drop districts that may no longer belong once states change;
          // full prune happens after districts reload when user opens District.
          return {
            ...prev,
            states: nextStates,
            districts:
              nextStates.length === 0
                ? []
                : prev.districts,
          };
        }
        case 'district':
          return { ...prev, districts: toggleValue(prev.districts, value) };
        case 'category': {
          const nextCategories = toggleValue(prev.categories, value);
          const allowedTags = new Set(
            listWrittenStoryTagsForCategories(categoryTagsMap, nextCategories),
          );
          return {
            ...prev,
            categories: nextCategories,
            tags: prev.tags.filter((tag) => allowedTags.has(tag)),
          };
        }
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
    const validDistricts =
      districtNames.length > 0
        ? draft.districts.filter((name) => districtNames.includes(name))
        : draft.districts;
    const allowedTags = new Set(
      listWrittenStoryTagsForCategories(categoryTagsMap, draft.categories),
    );

    onApply({
      ...draft,
      districts: validDistricts,
      tags: SHOW_JOURNEY_FILTER_TAGS
        ? draft.tags.filter((tag) => allowedTags.has(tag))
        : [],
    });
    onClose();
  };

  const panelCopy =
    activeSection === 'dateRange' ? null : PANEL_COPY[activeSection];

  const isGeoLoading =
    (activeSection === 'state' && statesLoading) ||
    (activeSection === 'district' && districtsLoading);

  const geoError =
    activeSection === 'state'
      ? statesError
      : activeSection === 'district'
        ? districtsError
        : null;

  const emptyMessage =
    activeSection === 'district' &&
    !districtsLoading &&
    !districtsError &&
    draft.states.length === 0
      ? 'Select a state to see districts.'
      : activeSection === 'tags' && draft.categories.length === 0
        ? 'Select a category to see available tags.'
        : geoError
          ? geoError
          : isGeoLoading
            ? 'Loading…'
            : 'No matches found.';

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
          <nav
            className={styles.sidebar}
            aria-label="Filter sections"
            data-filter-scroll
          >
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
                        max={
                          draft.dateTo && draft.dateTo < today
                            ? draft.dateTo
                            : today
                        }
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
                        max={today}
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
                <div className={styles.panelToolbar}>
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

                <div
                  className={styles.optionsList}
                  role="listbox"
                  aria-multiselectable="true"
                  data-filter-scroll
                >
                  {listOptions.length === 0 ? (
                    <p className={styles.emptyOptions}>{emptyMessage}</p>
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
