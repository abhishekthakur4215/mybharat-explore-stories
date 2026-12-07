"use client";

import { useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { ValidatedDateInput } from "@/components/admin/create/ValidatedDateInput";
import {
  countModerationFilterSections,
  type ModerationFilterSection,
} from "@/lib/filters/apply-moderation-filters";
import {
  fetchMasterDistrictsForStates,
  fetchMasterStates,
  formatMasterName,
  type MasterState,
} from "@/lib/api/states-districts";
import type { ModerationFiltersState } from "@/types/moderation";

import {
  FilterCalendarIcon,
  FilterChevronIcon,
  FilterIdIcon,
  FilterMapIcon,
  FilterUserIcon,
} from "@/components/landing/journeys/JourneyFilterIcons";
import { SearchIcon } from "@/components/landing/journeys/JourneyTabIcons";
import styles from "@/components/landing/journeys/journeys-filter.module.css";

type ModerationFiltersPopupProps = {
  open: boolean;
  appliedFilters: ModerationFiltersState;
  onClose: () => void;
  onApply: (filters: ModerationFiltersState) => void;
  /** Podcasts have no state/district, so drop those filter sections. */
  hideLocationFilters?: boolean;
};

type VisibleModerationFilterSection = Exclude<
  ModerationFilterSection,
  "userType"
>;

const FILTER_SECTIONS: {
  key: VisibleModerationFilterSection;
  label: string;
}[] = [
  { key: "state", label: "State" },
  { key: "district", label: "District" },
  { key: "userName", label: "Submitted by" },
  { key: "mbpId", label: "MBP ID" },
  // User Type / Youth Type hidden in UI for now.
  { key: "dateRange", label: "Date Range" },
];

const SECTION_ICONS: Record<
  VisibleModerationFilterSection,
  (props: { className?: string }) => ReactNode
> = {
  state: FilterMapIcon,
  district: FilterMapIcon,
  userName: FilterUserIcon,
  mbpId: FilterIdIcon,
  dateRange: FilterCalendarIcon,
};

const PANEL_COPY: Record<
  Extract<VisibleModerationFilterSection, "state" | "district">,
  { heading: string; placeholder: string }
> = {
  state: { heading: "Select state", placeholder: "Search states..." },
  district: { heading: "Select district", placeholder: "Search districts..." },
};

const TEXT_PANEL_COPY: Record<
  Extract<VisibleModerationFilterSection, "userName" | "mbpId">,
  { heading: string; placeholder: string }
> = {
  userName: {
    heading: "Enter submitted by",
    placeholder: "Search by submitter name...",
  },
  mbpId: { heading: "Enter MBP ID", placeholder: "Search by MBP ID..." },
};

function toggleValue(list: string[], value: string): string[] {
  return list.includes(value)
    ? list.filter((item) => item !== value)
    : [...list, value];
}

/** Today as YYYY-MM-DD — submission dates can't be in the future. */
function todayIso(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

/** Smaller of two ISO date strings (ISO dates compare lexicographically). */
function earlierIso(a: string, b: string): string {
  return a <= b ? a : b;
}

/**
 * Moderation filter popup — State, District, Username, MBP ID, Date Range.
 * User Type is hidden in the UI for now.
 *
 * State / District options load from the same CDN master as create-written-story
 * (`fetchMasterStates` / `fetchMasterDistricts` via `states-districts.ts`).
 * Date fields use ValidatedDateInput (same calendar as management / create).
 */
export function ModerationFiltersPopup({
  open,
  appliedFilters,
  onClose,
  onApply,
  hideLocationFilters = false,
}: ModerationFiltersPopupProps) {
  const visibleSections = hideLocationFilters
    ? FILTER_SECTIONS.filter(
        (section) => section.key !== "state" && section.key !== "district",
      )
    : FILTER_SECTIONS;
  const firstSection = visibleSections[0].key;
  const titleId = useId();
  const fromId = useId();
  const toId = useId();
  const userNameId = useId();
  const mbpIdInputId = useId();
  const [activeSection, setActiveSection] =
    useState<VisibleModerationFilterSection>(firstSection);
  const [draft, setDraft] = useState(appliedFilters);
  const [searchQuery, setSearchQuery] = useState("");
  const today = todayIso();

  const [states, setStates] = useState<MasterState[]>([]);
  const [statesLoading, setStatesLoading] = useState(false);
  const [statesError, setStatesError] = useState<string | null>(null);

  const [districtNames, setDistrictNames] = useState<string[]>([]);
  const [districtsLoading, setDistrictsLoading] = useState(false);
  const [districtsError, setDistrictsError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setDraft(appliedFilters);
    setActiveSection(firstSection);
    setSearchQuery("");
  }, [open, appliedFilters, firstSection]);

  useEffect(() => {
    if (!open) return;

    const html = document.documentElement;
    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflow = html.style.overflow;
    document.body.style.overflow = "hidden";
    html.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    const onWheel = (event: WheelEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) {
        event.preventDefault();
        return;
      }
      const scrollRoot = target.closest("[data-filter-scroll]");
      if (scrollRoot instanceof HTMLElement) {
        scrollRoot.scrollTop += event.deltaY;
        event.preventDefault();
        return;
      }
      event.preventDefault();
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      document.body.style.overflow = previousBodyOverflow;
      html.style.overflow = previousHtmlOverflow;
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("wheel", onWheel);
    };
  }, [open, onClose]);

  useEffect(() => {
    setSearchQuery("");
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
        setStatesError("Unable to load states. Please try again.");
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
      .filter((id): id is number => typeof id === "number");
  }, [draft.states, stateNameToId]);

  const selectedStateIdsKey = selectedStateIds.join(",");

  useEffect(() => {
    if (!open) return;
    if (activeSection !== "district" && draft.states.length === 0) return;
    if (!selectedStateIdsKey) {
      setDistrictNames([]);
      setDistrictsError(null);
      setDistrictsLoading(false);
      return;
    }

    const stateIds = selectedStateIdsKey
      .split(",")
      .map(Number)
      .filter((id) => Number.isFinite(id));

    let cancelled = false;
    setDistrictsLoading(true);
    setDistrictsError(null);

    fetchMasterDistrictsForStates(stateIds)
      .then((districts) => {
        if (cancelled) return;
        const names = Array.from(
          new Set(districts.map((district) => formatMasterName(district.name))),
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
        setDistrictsError("Unable to load districts. Please try again.");
      })
      .finally(() => {
        if (!cancelled) setDistrictsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, activeSection, draft.states.length, selectedStateIdsKey]);

  const sectionCounts = countModerationFilterSections(draft);

  const listOptions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    let options: string[] = [];
    switch (activeSection) {
      case "state":
        options = stateDisplayNames;
        break;
      case "district":
        options = districtNames;
        break;
      default:
        options = [];
    }
    if (!query) return options;
    return options.filter((option) => option.toLowerCase().includes(query));
  }, [activeSection, districtNames, searchQuery, stateDisplayNames]);

  const selectedForSection = useMemo(() => {
    switch (activeSection) {
      case "state":
        return draft.states;
      case "district":
        return draft.districts;
      default:
        return [];
    }
  }, [activeSection, draft]);

  if (!open) return null;

  function toggleOption(value: string) {
    setDraft((prev) => {
      switch (activeSection) {
        case "state": {
          const nextStates = toggleValue(prev.states, value);
          return {
            ...prev,
            states: nextStates,
            districts: nextStates.length === 0 ? [] : prev.districts,
          };
        }
        case "district":
          return { ...prev, districts: toggleValue(prev.districts, value) };
        default:
          return prev;
      }
    });
  }

  function handleCancel() {
    setDraft(appliedFilters);
    onClose();
  }

  function handleApply() {
    const validDistricts =
      districtNames.length > 0
        ? draft.districts.filter((name) => districtNames.includes(name))
        : draft.districts;

    onApply({
      ...draft,
      // User Type is hidden — never keep stale selections.
      userTypes: [],
      districts: validDistricts,
    });
    onClose();
  }

  const panelCopy =
    activeSection === "state" || activeSection === "district"
      ? PANEL_COPY[activeSection]
      : null;

  const textPanelCopy =
    activeSection === "userName" || activeSection === "mbpId"
      ? TEXT_PANEL_COPY[activeSection]
      : null;

  const isGeoLoading =
    (activeSection === "state" && statesLoading) ||
    (activeSection === "district" && districtsLoading);

  const geoError =
    activeSection === "state"
      ? statesError
      : activeSection === "district"
        ? districtsError
        : null;

  const emptyMessage =
    activeSection === "district" &&
    !districtsLoading &&
    !districtsError &&
    draft.states.length === 0
      ? "Select a state to see districts."
      : geoError
        ? geoError
        : isGeoLoading
          ? "Loading…"
          : "No matches found.";

  return createPortal(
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
            {visibleSections.map((section) => {
              const Icon = SECTION_ICONS[section.key];
              const isActive = activeSection === section.key;
              const count = sectionCounts[section.key];

              return (
                <button
                  key={section.key}
                  type="button"
                  className={`${styles.sidebarItem} ${isActive ? styles.sidebarItemActive : ""}`}
                  aria-current={isActive ? "true" : undefined}
                  onClick={() => setActiveSection(section.key)}
                >
                  <span className={styles.sidebarItemMain}>
                    <span className={styles.sidebarIcon}>
                      <Icon />
                    </span>
                    <span className={styles.sidebarLabelRow}>
                      <span className={styles.sidebarLabel}>
                        {section.label}
                      </span>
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
            {activeSection === "dateRange" ? (
              <>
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
                      // Can't be in the future, and not after the To date.
                      maxDate={earlierIso(draft.dateTo || today, today)}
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
                      // Submission dates can't be in the future.
                      maxDate={today}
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
              </>
            ) : textPanelCopy ? (
              <>
                <h3 className={styles.panelHeading}>{textPanelCopy.heading}</h3>
                <div className={styles.searchField}>
                  <input
                    id={
                      activeSection === "userName" ? userNameId : mbpIdInputId
                    }
                    type="search"
                    className={styles.searchInput}
                    placeholder={textPanelCopy.placeholder}
                    value={
                      activeSection === "userName"
                        ? draft.userName
                        : draft.mbpId
                    }
                    onChange={(event) => {
                      const value = event.target.value;
                      setDraft((prev) =>
                        activeSection === "userName"
                          ? { ...prev, userName: value }
                          : { ...prev, mbpId: value },
                      );
                    }}
                    aria-label={textPanelCopy.placeholder}
                  />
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
                            className={`${styles.checkbox} ${checked ? styles.checkboxChecked : ""}`}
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
    </div>,
    document.body,
  );
}
