'use client';

import Link from 'next/link';
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  ADMIN_CATEGORIES,
  ADMIN_CONTENT_TYPES,
  ADMIN_STATUSES,
  type AdminStoryRow,
} from '@/data/admin-stories';
import { listArticles } from '@/lib/api/articles';
import { getPodcastApiItems } from '@/lib/api/podcasts';
import { fetchPodcastEpisodesInBrowser } from '@/lib/api/podcasts-browser';
import {
  adminStatusToArticleStatus,
  buildAdminStoryViewHref,
  mapArticleToAdminStoryRow,
} from '@/lib/mappers/article-to-admin-row';
import {
  mapPodcastEpisodeToAdminStoryRow,
  mapPodcastItemsToAdminStoryRows,
} from '@/lib/mappers/podcast-to-admin-row';

import { CreateNewStoryModal } from '@/components/admin/create/CreateNewStoryModal';

import {
  CalendarIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  DuplicateIcon,
  EditIcon,
  PlusIcon,
  ViewIcon,
} from './AdminIcons';
import styles from './admin-management.module.css';

const PAGE_SIZE_OPTIONS = [10, 20, 50] as const;

type FiltersState = {
  contentType: string[];
  category: string[];
  status: string[];
  dateFrom: string;
  dateTo: string;
};

const EMPTY_FILTERS: FiltersState = {
  contentType: [],
  category: [],
  status: [],
  dateFrom: '',
  dateTo: '',
};

type FilterKey = 'contentType' | 'category' | 'status';
type OpenFilter = FilterKey | 'dateRange' | null;

type MultiSelectFilterProps = {
  filterKey: FilterKey;
  label: string;
  options: readonly string[];
  selected: string[];
  open: boolean;
  onOpen: (key: FilterKey) => void;
  onToggle: (key: FilterKey, value: string) => void;
};

type Ux4gCheckboxProps = {
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  'aria-label'?: string;
  className?: string;
};

function Ux4gCheckbox({
  checked,
  onChange,
  disabled,
  'aria-label': ariaLabel,
  className,
}: Ux4gCheckboxProps) {
  return (
    <label
      className={`ux4g-checkbox ${styles.tableCheckbox}${className ? ` ${className}` : ''}`}
    >
      <input
        type="checkbox"
        className="ux4g-checkbox-input"
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        aria-label={ariaLabel}
      />
      <span className="ux4g-checkbox-control">
        <span className="ux4g-checkmark" />
      </span>
    </label>
  );
}

function MultiSelectFilter({
  filterKey,
  label,
  options,
  selected,
  open,
  onOpen,
  onToggle,
}: MultiSelectFilterProps) {
  const menuId = useId();
  const visibleOptions = options.filter((option) => option !== 'All');
  const buttonLabel =
    selected.length === 0
      ? label
      : selected.length === 1
        ? selected[0]
        : `${label} (${selected.length})`;

  return (
    <div className={styles.filterControl}>
      <button
        type="button"
        className={`ux4g-btn ux4g-btn-outline-primary ux4g-btn-md ${styles.filterButton} ${
          selected.length > 0 ? styles.filterButtonActive : ''
        }`}
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => onOpen(filterKey)}
      >
        <span className={styles.filterButtonLabel}>{buttonLabel}</span>
        <ChevronDownIcon
          className={`${styles.filterChevron} ${
            open ? styles.filterChevronOpen : ''
          }`}
        />
      </button>

      {open ? (
        <div id={menuId} className={styles.filterMenu} role="group" aria-label={label}>
          {visibleOptions.map((option) => (
            <label key={option} className={`ux4g-checkbox ${styles.filterOption}`}>
              <input
                type="checkbox"
                className="ux4g-checkbox-input"
                checked={selected.includes(option)}
                onChange={() => onToggle(filterKey, option)}
              />
              <span className="ux4g-checkbox-control">
                <span className="ux4g-checkmark" />
              </span>
              <span className="ux4g-text ux4g-fs-14 ux4g-lh-20">{option}</span>
            </label>
          ))}
        </div>
      ) : null}
    </div>
  );
}

const DATE_INPUT_MIN = '1900-01-01';
const DATE_INPUT_MAX = '2100-12-31';
const DATE_YEAR_MIN = 1900;
const DATE_YEAR_MAX = 2100;

function daysInMonth(month: number, year: number): number {
  return new Date(year, month, 0).getDate();
}

function toIsoDate(day: string, month: string, year: string): string | null {
  if (year.length !== 4 || month.length !== 2 || day.length !== 2) return null;

  const yearNum = Number(year);
  const monthNum = Number(month);
  const dayNum = Number(day);
  if (
    yearNum < DATE_YEAR_MIN ||
    yearNum > DATE_YEAR_MAX ||
    monthNum < 1 ||
    monthNum > 12 ||
    dayNum < 1 ||
    dayNum > daysInMonth(monthNum, yearNum)
  ) {
    return null;
  }

  return `${year}-${month}-${day}`;
}

/** Convert ISO (YYYY-MM-DD) → display (dd/mm/yyyy). */
function isoToDisplay(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
  const [year, month, day] = iso.split('-');
  return `${day}/${month}/${year}`;
}

/** Convert typed dd/mm/yyyy → ISO when complete and valid. */
function displayToIso(display: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(display);
  if (!match) return null;
  return toIsoDate(match[1], match[2], match[3]);
}

/**
 * Mask to dd/mm/yyyy while typing:
 * - Day 1–31, month 1–12 only
 * - Ambiguous first digits stay single (day 0–3, month 0–1) so "23" works
 * - Unambiguous first digits pad (day 4–9 → 0X, month 2–9 → 0X)
 * - Invalid 2nd digit pads the 1st with 0 and reuses the key for next segment
 * - Year digits must fit [DATE_YEAR_MIN, DATE_YEAR_MAX]
 */
function isValidYearPrefix(prefix: string): boolean {
  if (!prefix) return true;
  const low = Number(prefix.padEnd(4, '0'));
  const high = Number(prefix.padEnd(4, '9'));
  return high >= DATE_YEAR_MIN && low <= DATE_YEAR_MAX;
}

function formatDateTyping(raw: string): string {
  const input = raw.replace(/\D/g, '');
  let day = '';
  let month = '';
  let year = '';
  let index = 0;

  while (index < input.length && day.length < 2) {
    const digit = input[index];
    index += 1;

    if (day.length === 0) {
      if (digit >= '0' && digit <= '3') {
        day = digit;
      } else if (digit >= '4' && digit <= '9') {
        day = `0${digit}`;
      }
      continue;
    }

    const candidate = `${day}${digit}`;
    const dayNum = Number(candidate);
    if (dayNum >= 1 && dayNum <= 31) {
      day = candidate;
    } else if (day !== '0') {
      day = `0${day}`;
      index -= 1;
    }
  }

  while (index < input.length && month.length < 2) {
    const digit = input[index];
    index += 1;

    if (month.length === 0) {
      if (digit === '0' || digit === '1') {
        month = digit;
      } else if (digit >= '2' && digit <= '9') {
        month = `0${digit}`;
      }
      continue;
    }

    const candidate = `${month}${digit}`;
    const monthNum = Number(candidate);
    if (monthNum >= 1 && monthNum <= 12) {
      month = candidate;
    } else if (month !== '0') {
      month = `0${month}`;
      index -= 1;
    }
  }

  if (day.length === 2 && month.length === 2) {
    const monthNum = Number(month);
    const yearHint = year.length === 4 ? Number(year) : new Date().getFullYear();
    const maxDay = daysInMonth(monthNum, yearHint);
    if (Number(day) > maxDay) {
      day = String(maxDay).padStart(2, '0');
    }
  }

  while (index < input.length && year.length < 4) {
    const digit = input[index];
    index += 1;
    if (digit < '0' || digit > '9') continue;
    const candidate = `${year}${digit}`;
    if (isValidYearPrefix(candidate)) {
      year = candidate;
    }
  }

  if (day.length === 2 && month.length === 2 && year.length === 4) {
    const maxDay = daysInMonth(Number(month), Number(year));
    if (Number(day) > maxDay) {
      day = String(maxDay).padStart(2, '0');
    }
  }

  if (year.length > 0) return `${day}/${month}/${year}`;
  if (month.length > 0) return `${day}/${month}`;
  return day;
}

type DateRangeFilterProps = {
  dateFrom: string;
  dateTo: string;
  open: boolean;
  onOpen: () => void;
  onChange: (key: 'dateFrom' | 'dateTo', value: string) => void;
};

function DateTextField({
  label,
  isoValue,
  minIso,
  maxIso,
  onChange,
}: {
  label: string;
  isoValue: string;
  minIso?: string;
  maxIso?: string;
  onChange: (iso: string) => void;
}) {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState('');
  const pickerRef = useRef<HTMLInputElement>(null);
  const text = focused ? draft : isoToDisplay(isoValue);
  const isCompleteInvalid =
    focused && draft.length === 10 && displayToIso(draft) === null;

  function commitText(nextText: string) {
    const masked = formatDateTyping(nextText);
    setDraft(masked);
    if (!masked) {
      onChange('');
      return;
    }
    const iso = displayToIso(masked);
    if (iso) onChange(iso);
  }

  return (
    <div className={`ux4g-input-container ${styles.dateField}`}>
      <span className="ux4g-label-m-default ux4g-text ux4g-fs-12 ux4g-lh-16">
        {label}
      </span>
      <div
        className={`ux4g-input ${isCompleteInvalid ? styles.dateInputInvalid : ''}`}
      >
        <input
          type="text"
          inputMode="numeric"
          placeholder="dd/mm/yyyy"
          autoComplete="off"
          maxLength={10}
          value={text}
          aria-invalid={isCompleteInvalid || undefined}
          className="ux4g-input-input"
          onFocus={() => {
            setFocused(true);
            setDraft(isoToDisplay(isoValue));
          }}
          onChange={(event) => commitText(event.target.value)}
          onBlur={() => {
            const iso = displayToIso(draft);
            if (iso) {
              onChange(iso);
            } else if (!draft) {
              onChange('');
            }
            // Incomplete/invalid draft is discarded; display falls back to isoValue.
            setFocused(false);
            setDraft('');
          }}
        />
        <div className="ux4g-input-actions">
          <button
            type="button"
            className="ux4g-icon-btn ux4g-icon-btn-sm"
            aria-label={`Open ${label} calendar`}
            onClick={() => {
              const picker = pickerRef.current;
              if (!picker) return;
              try {
                if (typeof picker.showPicker === 'function') {
                  picker.showPicker();
                } else {
                  picker.click();
                }
              } catch {
                picker.click();
              }
            }}
          >
            <CalendarIcon />
          </button>
        </div>
        <input
          ref={pickerRef}
          type="date"
          className={styles.datePickerHidden}
          value={isoValue || ''}
          min={minIso || DATE_INPUT_MIN}
          max={maxIso || DATE_INPUT_MAX}
          tabIndex={-1}
          aria-hidden="true"
          onChange={(event) => {
            const next = event.target.value;
            if (!next) {
              onChange('');
              setDraft('');
              return;
            }
            if (!/^\d{4}-\d{2}-\d{2}$/.test(next)) return;
            const year = Number(next.slice(0, 4));
            if (year < DATE_YEAR_MIN || year > DATE_YEAR_MAX) return;
            onChange(next);
            setDraft(isoToDisplay(next));
          }}
        />
      </div>
    </div>
  );
}

function DateRangeFilter({
  dateFrom,
  dateTo,
  open,
  onOpen,
  onChange,
}: DateRangeFilterProps) {
  const menuId = useId();
  const hasValue = Boolean(dateFrom || dateTo);

  return (
    <div className={`${styles.filterControl} ${styles.dateFilterControl}`}>
      <button
        type="button"
        className={`ux4g-btn ux4g-btn-outline-primary ux4g-btn-md ${styles.filterButton} ${styles.filterButtonWide} ${
          hasValue ? styles.filterButtonActive : ''
        }`}
        aria-expanded={open}
        aria-controls={menuId}
        onClick={onOpen}
      >
        <span className={styles.filterButtonLabel}>
          {hasValue ? 'Date Range (selected)' : 'Date Range'}
        </span>
        <ChevronDownIcon
          className={`${styles.filterChevron} ${
            open ? styles.filterChevronOpen : ''
          }`}
        />
      </button>

      {open ? (
        <div id={menuId} className={styles.dateMenu}>
          <DateTextField
            label="From"
            isoValue={dateFrom}
            maxIso={dateTo || DATE_INPUT_MAX}
            onChange={(value) => onChange('dateFrom', value)}
          />
          <DateTextField
            label="To"
            isoValue={dateTo}
            minIso={dateFrom || DATE_INPUT_MIN}
            onChange={(value) => onChange('dateTo', value)}
          />
        </div>
      ) : null}
    </div>
  );
}

function getVisiblePages(
  current: number,
  total: number,
): (number | 'ellipsis')[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, index) => index + 1);
  }
  if (current <= 4) {
    return [1, 2, 3, 4, 5, 6, 'ellipsis', total];
  }
  if (current >= total - 3) {
    return [
      1,
      'ellipsis',
      total - 5,
      total - 4,
      total - 3,
      total - 2,
      total - 1,
      total,
    ];
  }
  return [1, 'ellipsis', current - 1, current, current + 1, 'ellipsis', total];
}

function matchesFilters(row: AdminStoryRow, filters: FiltersState): boolean {
  if (filters.contentType.length > 0 && !filters.contentType.includes(row.type)) {
    return false;
  }
  if (filters.category.length > 0 && !filters.category.includes(row.category)) {
    return false;
  }
  if (filters.status.length > 0 && !filters.status.includes(row.status)) {
    return false;
  }

  if (filters.dateFrom || filters.dateTo) {
    const rowDate = new Date(
      `${row.dateCreated} ${new Date().getFullYear()} 12:00:00`,
    );
    if (Number.isNaN(rowDate.getTime())) return false;

    if (filters.dateFrom) {
      const from = new Date(`${filters.dateFrom}T00:00:00`);
      if (rowDate < from) return false;
    }
    if (filters.dateTo) {
      const to = new Date(`${filters.dateTo}T23:59:59`);
      if (rowDate > to) return false;
    }
  }

  return true;
}

function shouldIncludeWrittenStories(filters: FiltersState): boolean {
  if (filters.contentType.length === 0) return true;
  return filters.contentType.includes('Written Story');
}

function shouldIncludePodcasts(filters: FiltersState): boolean {
  if (filters.contentType.length === 0) return true;
  return filters.contentType.includes('Podcast');
}

export function SuccessStoriesManagement() {
  const titleId = useId();
  const filtersRef = useRef<HTMLDivElement>(null);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [filters, setFilters] = useState<FiltersState>(EMPTY_FILTERS);
  const [openFilter, setOpenFilter] = useState<OpenFilter>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(10);

  const [articleRows, setArticleRows] = useState<AdminStoryRow[]>([]);
  const [articleTotal, setArticleTotal] = useState(0);
  const [podcastRows, setPodcastRows] = useState<AdminStoryRow[]>([]);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const articleTotalRef = useRef(0);
  articleTotalRef.current = articleTotal;

  const includeWritten = shouldIncludeWrittenStories(filters);
  const includePodcast = shouldIncludePodcasts(filters);

  const loadArticles = useCallback(async () => {
    if (!includeWritten) {
      setArticleRows([]);
      setArticleTotal(0);
      return;
    }

    const rangeStart = (currentPage - 1) * pageSize;
    // Podcast-only virtual pages after the article segment still need articleTotal;
    // skip the list body fetch once we know we're past the last article.
    if (
      articleTotalRef.current > 0 &&
      includePodcast &&
      rangeStart >= articleTotalRef.current
    ) {
      setArticleRows([]);
      return;
    }

    setListLoading(true);
    setListError(null);

    try {
      const categoryName =
        filters.category.length === 1 ? filters.category[0] : undefined;
      const articleStatus = adminStatusToArticleStatus(filters.status);
      const apiPage = Math.floor(rangeStart / pageSize) + 1;

      const result = await listArticles({
        page: apiPage,
        offset: pageSize,
        category_name: categoryName,
        article_status: articleStatus,
      });

      setArticleRows(
        result.data
          .map(mapArticleToAdminStoryRow)
          .filter((row): row is NonNullable<typeof row> => row != null),
      );
      setArticleTotal(result.meta.total);
    } catch (error) {
      setArticleRows([]);
      setArticleTotal(0);
      setListError(
        error instanceof Error
          ? error.message
          : 'Failed to load written stories.',
      );
    } finally {
      setListLoading(false);
    }
  }, [
    includeWritten,
    includePodcast,
    currentPage,
    pageSize,
    filters.category,
    filters.status,
  ]);

  const loadPodcasts = useCallback(async () => {
    if (!includePodcast) {
      setPodcastRows([]);
      return;
    }

    try {
      let rows: AdminStoryRow[] = [];
      try {
        const items = await getPodcastApiItems();
        rows = mapPodcastItemsToAdminStoryRows(items);
      } catch {
        rows = [];
      }

      if (rows.length === 0) {
        const episodes = await fetchPodcastEpisodesInBrowser();
        rows = episodes.map(mapPodcastEpisodeToAdminStoryRow);
      }

      setPodcastRows(rows);
    } catch (error) {
      setPodcastRows([]);
      if (!includeWritten) {
        setListError(
          error instanceof Error
            ? error.message
            : 'Failed to load podcasts.',
        );
      }
    }
  }, [includePodcast, includeWritten]);

  useEffect(() => {
    void loadArticles();
  }, [loadArticles]);

  useEffect(() => {
    void loadPodcasts();
  }, [loadPodcasts]);

  const filteredPodcastRows = useMemo(
    () => podcastRows.filter((row) => matchesFilters(row, filters)),
    [podcastRows, filters],
  );

  const writtenTotal = includeWritten ? articleTotal : 0;
  const podcastTotal = includePodcast ? filteredPodcastRows.length : 0;
  const totalItems = writtenTotal + podcastTotal;

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize) || 1);
  const safePage = Math.min(currentPage, totalPages);

  /** Virtual order: written stories (API) → podcasts (same feed as landing). */
  const pageRows = useMemo(() => {
    const rangeStart = (safePage - 1) * pageSize;
    const rangeEnd = rangeStart + pageSize;
    const rows: AdminStoryRow[] = [];

    if (includeWritten && rangeStart < writtenTotal) {
      const apiStart =
        Math.floor(rangeStart / pageSize) * pageSize;
      const sliceStart = Math.max(0, rangeStart - apiStart);
      const sliceEnd = Math.max(sliceStart, rangeEnd - apiStart);
      rows.push(
        ...articleRows
          .filter((row) => matchesFilters(row, filters))
          .slice(sliceStart, sliceEnd),
      );
    }

    if (includePodcast) {
      const podcastIndexStart = Math.max(0, rangeStart - writtenTotal);
      const podcastSlots = Math.max(
        0,
        rangeEnd - Math.max(rangeStart, writtenTotal),
      );
      if (podcastSlots > 0) {
        rows.push(
          ...filteredPodcastRows.slice(
            podcastIndexStart,
            podcastIndexStart + podcastSlots,
          ),
        );
      }
    }

    return rows;
  }, [
    safePage,
    pageSize,
    includeWritten,
    includePodcast,
    writtenTotal,
    articleRows,
    filteredPodcastRows,
    filters,
  ]);
  const visiblePages = getVisiblePages(safePage, totalPages);

  const allVisibleSelected =
    pageRows.length > 0 && pageRows.every((row) => selectedIds.has(row.id));

  useEffect(() => {
    function closeOnOutsideClick(event: PointerEvent) {
      if (
        filtersRef.current &&
        !filtersRef.current.contains(event.target as Node)
      ) {
        setOpenFilter(null);
      }
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpenFilter(null);
    }

    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, []);

  function updateFilter<K extends 'dateFrom' | 'dateTo'>(
    key: K,
    value: FiltersState[K],
  ) {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setCurrentPage(1);
  }

  function toggleFilter(key: FilterKey, value: string) {
    setFilters((prev) => {
      const selected = prev[key];
      return {
        ...prev,
        [key]: selected.includes(value)
          ? selected.filter((item) => item !== value)
          : [...selected, value],
      };
    });
    setCurrentPage(1);
  }

  function toggleOpenFilter(key: Exclude<OpenFilter, null>) {
    setOpenFilter((current) => (current === key ? null : key));
  }

  function toggleAllVisible() {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        pageRows.forEach((row) => next.delete(row.id));
      } else {
        pageRows.forEach((row) => next.add(row.id));
      }
      return next;
    });
  }

  function toggleRow(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className={`ux4g-container-fluid ${styles.page}`}>
      <div className={`ux4g-container-fluid ${styles.inner}`}>
        <header className={styles.header}>
          <h1
            id={titleId}
            className={`ux4g-text ux4g-fs-28 ux4g-fw-semibold ux4g-lh-32 ${styles.title}`}
          >
            Success Stories Management
          </h1>
          <p
            className={`ux4g-text ux4g-fs-16 ux4g-fw-regular ux4g-lh-24 ${styles.subtitle}`}
          >
            Manage stories, podcasts, and reels displayed on MY Bharat platform.
          </p>
        </header>

        <div className={styles.content}>
          <div
            className={styles.toolbar}
            role="toolbar"
            aria-label="Story filters and actions"
          >
          <div ref={filtersRef} className={styles.filters}>
            <MultiSelectFilter
              filterKey="contentType"
              label="Content Type"
              options={ADMIN_CONTENT_TYPES}
              selected={filters.contentType}
              open={openFilter === 'contentType'}
              onOpen={toggleOpenFilter}
              onToggle={toggleFilter}
            />
            <MultiSelectFilter
              filterKey="category"
              label="Category"
              options={ADMIN_CATEGORIES}
              selected={filters.category}
              open={openFilter === 'category'}
              onOpen={toggleOpenFilter}
              onToggle={toggleFilter}
            />
            <MultiSelectFilter
              filterKey="status"
              label="Status"
              options={ADMIN_STATUSES}
              selected={filters.status}
              open={openFilter === 'status'}
              onOpen={toggleOpenFilter}
              onToggle={toggleFilter}
            />
            <DateRangeFilter
              dateFrom={filters.dateFrom}
              dateTo={filters.dateTo}
              open={openFilter === 'dateRange'}
              onOpen={() => toggleOpenFilter('dateRange')}
              onChange={updateFilter}
            />
          </div>

          <button
            type="button"
            className={`ux4g-btn ux4g-btn-primary ux4g-btn-md ${styles.createBtn}`}
            onClick={() => setCreateModalOpen(true)}
          >
            <PlusIcon />
            Create New Story
          </button>
        </div>

        <CreateNewStoryModal
          open={createModalOpen}
          onClose={() => setCreateModalOpen(false)}
        />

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
                  <th scope="col">
                    <div className={styles.titleCell}>
                      <Ux4gCheckbox
                        checked={allVisibleSelected}
                        onChange={toggleAllVisible}
                        disabled={pageRows.length === 0}
                        aria-label="Select all stories on this page"
                      />
                      <span
                        className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.thLabel}`}
                      >
                        Story Title
                      </span>
                    </div>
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
                  <th scope="col" className={`${styles.thActions} ${styles.colActions}`}>
                    <span
                      className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.thLabel}`}
                    >
                      Actions
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {listLoading && pageRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.emptyState}`}
                    >
                      Loading stories…
                    </td>
                  </tr>
                ) : listError && pageRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.emptyState}`}
                      role="alert"
                    >
                      {listError}
                    </td>
                  </tr>
                ) : pageRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.emptyState}`}
                    >
                      No stories match the selected filters.
                    </td>
                  </tr>
                ) : (
                  pageRows.map((row) => {
                    const viewHref = buildAdminStoryViewHref(row);
                    return (
                    <tr key={row.id}>
                      <td>
                        <div className={styles.titleCell}>
                          <Ux4gCheckbox
                            checked={selectedIds.has(row.id)}
                            onChange={() => toggleRow(row.id)}
                            aria-label={`Select ${row.title}`}
                          />
                          <span
                            className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.storyTitle}`}
                            title={row.title}
                          >
                            {row.title}
                          </span>
                        </div>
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
                            <Link
                              href={viewHref}
                              className="ux4g-icon-btn ux4g-icon-btn-outline-primary ux4g-icon-btn-sm"
                              aria-label={`View ${row.title}`}
                            >
                              <ViewIcon />
                            </Link>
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
                          <button
                            type="button"
                            className="ux4g-icon-btn ux4g-icon-btn-outline-primary ux4g-icon-btn-sm"
                            aria-label={`Duplicate ${row.title}`}
                          >
                            <DuplicateIcon />
                          </button>
                          <button
                            type="button"
                            className="ux4g-icon-btn ux4g-icon-btn-outline-primary ux4g-icon-btn-sm"
                            aria-label={`Edit ${row.title}`}
                          >
                            <EditIcon />
                          </button>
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
                  onClick={() => setCurrentPage(Math.max(1, safePage - 1))}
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
                      onClick={() => setCurrentPage(page)}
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
                    setCurrentPage(Math.min(totalPages, safePage + 1))
                  }
                  disabled={safePage === totalPages}
                  aria-label="Next page"
                >
                  <ChevronRightIcon />
                </button>
              </div>

              <div className={`ux4g-page-size ${styles.paginationMeta}`}>
                <span className="ux4g-text ux4g-fs-12 ux4g-lh-16">
                  Showing
                </span>
                <div className="ux4g-page-size-select-wrapper has-value">
                  <label htmlFor="admin-stories-page-size" className={styles.visuallyHidden}>
                    Items per page
                  </label>
                  <select
                    id="admin-stories-page-size"
                    value={pageSize}
                    onChange={(event) => {
                      setPageSize(Number(event.target.value));
                      setCurrentPage(1);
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
        </div>
      </div>
    </div>
  );
}
