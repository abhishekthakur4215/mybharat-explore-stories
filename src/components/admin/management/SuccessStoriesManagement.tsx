"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";

import { SUCCESS_STORIES_HOME_HREF } from "@/constants/constants";
import { useApp } from "@/contexts/context";
import { Toast } from "@/components/ui/Toast/Toast";
import { ADMIN_CREATE_ROUTES } from "@/data/admin-create";
import {
  ADMIN_CONTENT_TYPES,
  ADMIN_STATUSES,
  type AdminStoryRow,
} from "@/data/admin-stories";
import { WRITTEN_STORY_CATEGORIES } from "@/data/written-story-form";
import { createArticle, fetchMyArticles, getArticle } from "@/lib/api/articles";
import {
  fetchBlogModerationList,
  fetchWrittenStoryDetails,
  postBlog,
} from "@/lib/api/blog-moderation";
import { getPodcastApiItems } from "@/lib/api/podcasts";
import { fetchPodcastEpisodesInBrowser } from "@/lib/api/podcasts-browser";
import {
  buildArticleEditHref,
  buildWrittenStoryEditHref,
  resolveAdminWrittenStoryBlogId,
} from "@/lib/admin/edit-hrefs";
import {
  adminContentTypeToQueryParam,
  queryParamToAdminContentType,
} from "@/lib/admin/my-stories-type";
import { getWrittenStoryCategoryNames } from "@/lib/api/written-story-categories";
import {
  adminStatusToArticleStatus,
  buildAdminStoryViewHref,
  mapArticleToAdminStoryRow,
} from "@/lib/mappers/article-to-admin-row";
import { mapArticleApiToCreatePayload } from "@/lib/mappers/article-to-create-payload";
import {
  adminStatusToBlogStatuses,
  mapBlogsToAdminStoryRows,
} from "@/lib/mappers/blog-to-admin-row";
import { mapBlogApiToCreatePayload } from "@/lib/mappers/blog-to-create-payload";
import {
  mapPodcastEpisodeToAdminStoryRow,
  mapPodcastItemsToAdminStoryRows,
} from "@/lib/mappers/podcast-to-admin-row";

import {
  CreateNewStoryModal,
  CREATE_STORY_MODAL_ID,
} from "@/components/admin/create/CreateNewStoryModal";

import {
  CalendarIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  DuplicateIcon,
  EditIcon,
  PlusIcon,
  ViewIcon,
} from "./AdminIcons";
import styles from "./admin-management.module.css";

const PAGE_SIZE_OPTIONS = [10, 20, 50] as const;
const DEFAULT_CONTENT_TYPE = "Written Story";

type FiltersState = {
  contentType: string[];
  category: string[];
  status: string[];
  dateFrom: string;
  dateTo: string;
};

function createEmptyFilters(contentType = DEFAULT_CONTENT_TYPE): FiltersState {
  return {
    contentType: [contentType],
    category: [],
    status: [],
    dateFrom: "",
    dateTo: "",
  };
}

type FilterKey = "contentType" | "category" | "status";
type OpenFilter = FilterKey | "dateRange" | null;

type MultiSelectFilterProps = {
  filterKey: FilterKey;
  label: string;
  options: readonly string[];
  selected: string[];
  open: boolean;
  onOpen: (key: FilterKey) => void;
  onToggle: (key: FilterKey, value: string) => void;
};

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
  const visibleOptions = options.filter((option) => option !== "All");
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
          selected.length > 0 ? styles.filterButtonActive : ""
        }`}
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => onOpen(filterKey)}
      >
        <span className={styles.filterButtonLabel}>{buttonLabel}</span>
        <ChevronDownIcon
          className={`${styles.filterChevron} ${
            open ? styles.filterChevronOpen : ""
          }`}
        />
      </button>

      {open ? (
        <div
          id={menuId}
          className={styles.filterMenu}
          role="group"
          aria-label={label}
        >
          {visibleOptions.map((option) => (
            <label
              key={option}
              className={`ux4g-checkbox ${styles.filterOption}`}
            >
              <input
                type="checkbox"
                className="ux4g-checkbox-input"
                checked={selected.includes(option)}
                onChange={() => onToggle(filterKey, option)}
              />
              <span className="ux4g-checkbox-control">
                <span className="ux4g-checkmark" />
              </span>
              <span
                className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.filterOptionLabel}`}
              >
                {option}
              </span>
            </label>
          ))}
        </div>
      ) : null}
    </div>
  );
}

const DATE_INPUT_MIN = "1900-01-01";
const DATE_INPUT_MAX = "2100-12-31";
const DATE_YEAR_MIN = 1900;
const DATE_YEAR_MAX = 2100;

const WEEKDAY_LABELS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"] as const;
const MONTH_LABELS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

/** Convert ISO (YYYY-MM-DD) → display (dd/mm/yyyy). */
function isoToDisplay(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
  const [year, month, day] = iso.split("-");
  return `${day}/${month}/${year}`;
}

function toIsoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function todayIso(): string {
  const now = new Date();
  return toIsoDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

function parseIso(
  iso: string,
): { year: number; month: number; day: number } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const year = Number(iso.slice(0, 4));
  const month = Number(iso.slice(5, 7));
  const day = Number(iso.slice(8, 10));
  if (
    year < DATE_YEAR_MIN ||
    year > DATE_YEAR_MAX ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return null;
  }
  return { year, month, day };
}

function isIsoInRange(iso: string, minIso: string, maxIso: string): boolean {
  return iso >= minIso && iso <= maxIso;
}

function buildMonthCells(year: number, month: number): Array<number | null> {
  const firstWeekday = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();
  const cells: Array<number | null> = [];
  for (let i = 0; i < firstWeekday; i += 1) cells.push(null);
  for (let day = 1; day <= daysInMonth; day += 1) cells.push(day);
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

type DateRangeFilterProps = {
  dateFrom: string;
  dateTo: string;
  open: boolean;
  onOpen: () => void;
  onChange: (key: "dateFrom" | "dateTo", value: string) => void;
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
  const rootRef = useRef<HTMLDivElement>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const minBound = minIso || DATE_INPUT_MIN;
  const maxBound = maxIso || DATE_INPUT_MAX;
  const display = isoToDisplay(isoValue);

  const seed = parseIso(isoValue) ?? parseIso(todayIso())!;
  const [viewYear, setViewYear] = useState(seed.year);
  const [viewMonth, setViewMonth] = useState(seed.month);

  function openCalendar() {
    const next = parseIso(isoValue) ?? parseIso(todayIso())!;
    setViewYear(next.year);
    setViewMonth(next.month);
    setCalendarOpen(true);
  }

  function closeCalendar() {
    setCalendarOpen(false);
  }

  useEffect(() => {
    if (!calendarOpen) return;

    function onPointerDown(event: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        closeCalendar();
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") closeCalendar();
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [calendarOpen]);

  function shiftMonth(delta: number) {
    const date = new Date(viewYear, viewMonth - 1 + delta, 1);
    const nextYear = date.getFullYear();
    if (nextYear < DATE_YEAR_MIN || nextYear > DATE_YEAR_MAX) return;
    setViewYear(nextYear);
    setViewMonth(date.getMonth() + 1);
  }

  function selectDay(day: number) {
    const iso = toIsoDate(viewYear, viewMonth, day);
    if (!isIsoInRange(iso, minBound, maxBound)) return;
    onChange(iso);
    closeCalendar();
  }

  function selectToday() {
    const iso = todayIso();
    if (!isIsoInRange(iso, minBound, maxBound)) return;
    onChange(iso);
    closeCalendar();
  }

  function clearDate() {
    onChange("");
    closeCalendar();
  }

  const cells = buildMonthCells(viewYear, viewMonth);
  const today = todayIso();
  const canGoPrev = !(viewYear === DATE_YEAR_MIN && viewMonth === 1);
  const canGoNext = !(viewYear === DATE_YEAR_MAX && viewMonth === 12);

  return (
    <div ref={rootRef} className={`ux4g-input-container ${styles.dateField}`}>
      <span className="ux4g-label-m-default ux4g-text ux4g-fs-12 ux4g-lh-16">
        {label}
      </span>
      <div
        className={`ux4g-input ${styles.dateInput} ${
          calendarOpen ? styles.dateInputOpen : ""
        }`}
        onClick={() => {
          if (calendarOpen) closeCalendar();
          else openCalendar();
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            if (calendarOpen) closeCalendar();
            else openCalendar();
          }
        }}
        role="button"
        tabIndex={0}
        aria-expanded={calendarOpen}
        aria-haspopup="dialog"
        aria-label={`${label} date, ${display || "not set"}. Activate to open calendar.`}
      >
        <input
          type="text"
          readOnly
          placeholder="dd/mm/yyyy"
          autoComplete="off"
          value={display}
          className={`ux4g-input-input ${styles.dateInputField}`}
          tabIndex={-1}
        />
        <div className={`ux4g-input-actions ${styles.dateInputActions}`}>
          <button
            type="button"
            className={`ux4g-icon-btn ux4g-icon-btn-sm ${styles.dateCalendarBtn}`}
            aria-label={`Open ${label} calendar`}
            tabIndex={-1}
            onClick={(event) => {
              event.stopPropagation();
              if (calendarOpen) closeCalendar();
              else openCalendar();
            }}
          >
            <CalendarIcon />
          </button>
        </div>
      </div>

      {calendarOpen ? (
        <div
          className={styles.calendarPopover}
          role="dialog"
          aria-label={`${label} calendar`}
          onClick={(event) => event.stopPropagation()}
          onKeyDown={(event) => event.stopPropagation()}
        >
          <div className={styles.calendarHeader}>
            <span className={styles.calendarMonthLabel}>
              {MONTH_LABELS[viewMonth - 1]}, {viewYear}
            </span>
            <div className={styles.calendarNav}>
              <button
                type="button"
                className={styles.calendarNavBtn}
                aria-label="Previous month"
                disabled={!canGoPrev}
                onClick={() => shiftMonth(-1)}
              >
                <ChevronLeftIcon />
              </button>
              <button
                type="button"
                className={styles.calendarNavBtn}
                aria-label="Next month"
                disabled={!canGoNext}
                onClick={() => shiftMonth(1)}
              >
                <ChevronRightIcon />
              </button>
            </div>
          </div>

          <div className={styles.calendarWeekdays}>
            {WEEKDAY_LABELS.map((day) => (
              <span key={day} className={styles.calendarWeekday}>
                {day}
              </span>
            ))}
          </div>

          <div className={styles.calendarGrid}>
            {cells.map((day, index) => {
              if (day == null) {
                return (
                  <span
                    key={`empty-${index}`}
                    className={styles.calendarDayEmpty}
                  />
                );
              }
              const iso = toIsoDate(viewYear, viewMonth, day);
              const disabled = !isIsoInRange(iso, minBound, maxBound);
              const selected = isoValue === iso;
              const isToday = today === iso;
              return (
                <button
                  key={iso}
                  type="button"
                  className={`${styles.calendarDay}${
                    selected ? ` ${styles.calendarDaySelected}` : ""
                  }${isToday && !selected ? ` ${styles.calendarDayToday}` : ""}`}
                  disabled={disabled}
                  aria-label={iso}
                  aria-pressed={selected}
                  onClick={() => selectDay(day)}
                >
                  {day}
                </button>
              );
            })}
          </div>

          <div className={styles.calendarFooter}>
            <button
              type="button"
              className={styles.calendarAction}
              onClick={clearDate}
            >
              Clear
            </button>
            <button
              type="button"
              className={styles.calendarAction}
              disabled={!isIsoInRange(today, minBound, maxBound)}
              onClick={selectToday}
            >
              Today
            </button>
          </div>
        </div>
      ) : null}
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
          hasValue ? styles.filterButtonActive : ""
        }`}
        aria-expanded={open}
        aria-controls={menuId}
        onClick={onOpen}
      >
        <span className={styles.filterButtonLabel}>
          {hasValue ? "Date Range (selected)" : "Date Range"}
        </span>
        <ChevronDownIcon
          className={`${styles.filterChevron} ${
            open ? styles.filterChevronOpen : ""
          }`}
        />
      </button>

      {open ? (
        <div id={menuId} className={styles.dateMenu}>
          <DateTextField
            label="From"
            isoValue={dateFrom}
            maxIso={dateTo || DATE_INPUT_MAX}
            onChange={(value) => onChange("dateFrom", value)}
          />
          <DateTextField
            label="To"
            isoValue={dateTo}
            minIso={dateFrom || DATE_INPUT_MIN}
            onChange={(value) => onChange("dateTo", value)}
          />
        </div>
      ) : null}
    </div>
  );
}

function getVisiblePages(
  current: number,
  total: number,
): (number | "ellipsis")[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, index) => index + 1);
  }
  if (current <= 4) {
    return [1, 2, 3, 4, 5, 6, "ellipsis", total];
  }
  if (current >= total - 3) {
    return [
      1,
      "ellipsis",
      total - 5,
      total - 4,
      total - 3,
      total - 2,
      total - 1,
      total,
    ];
  }
  return [1, "ellipsis", current - 1, current, current + 1, "ellipsis", total];
}

function matchesFilters(row: AdminStoryRow, filters: FiltersState): boolean {
  if (
    filters.contentType.length > 0 &&
    !filters.contentType.includes(row.type)
  ) {
    return false;
  }
  if (filters.category.length > 0 && !filters.category.includes(row.category)) {
    return false;
  }
  if (filters.status.length > 0 && !filters.status.includes(row.status)) {
    return false;
  }

  if (filters.dateFrom || filters.dateTo) {
    const rowMs = row.createdAtMs ?? 0;
    if (!rowMs) return false;

    if (filters.dateFrom) {
      const from = new Date(`${filters.dateFrom}T00:00:00`).getTime();
      if (rowMs < from) return false;
    }
    if (filters.dateTo) {
      const to = new Date(`${filters.dateTo}T23:59:59`).getTime();
      if (rowMs > to) return false;
    }
  }

  return true;
}

function shouldIncludeArticles(filters: FiltersState): boolean {
  return filters.contentType.includes("Article");
}

function shouldIncludeWrittenStories(filters: FiltersState): boolean {
  return filters.contentType.includes("Written Story");
}

function shouldIncludePodcasts(filters: FiltersState): boolean {
  return filters.contentType.includes("Podcast");
}

function canEditStoryRow(row: AdminStoryRow): boolean {
  if (row.status !== "Pending" && row.status !== "Draft") return false;
  return row.type === "Article" || row.type === "Written Story";
}

function articleEditHref(row: AdminStoryRow): string {
  const id =
    row.articleId != null ? String(row.articleId) : (row.id?.trim() ?? "");
  return buildArticleEditHref(id);
}

function writtenStoryEditHref(row: AdminStoryRow): string {
  const blogId = resolveAdminWrittenStoryBlogId(row.id?.trim() ?? "");
  return buildWrittenStoryEditHref(blogId);
}

function storyEditHref(row: AdminStoryRow): string | null {
  if (row.type === "Article") return articleEditHref(row);
  if (row.type === "Written Story") return writtenStoryEditHref(row);
  return null;
}

export function SuccessStoriesManagement() {
  const { user } = useApp();
  const authorUserId = user?.userId != null ? String(user.userId) : "";
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const typeFromUrl = searchParams.get("type");
  const contentTypeFromUrl = queryParamToAdminContentType(typeFromUrl);

  const titleId = useId();
  const filtersRef = useRef<HTMLDivElement>(null);
  const contentTypeFromUrlRef = useRef(contentTypeFromUrl);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [filters, setFilters] = useState<FiltersState>(() =>
    createEmptyFilters(contentTypeFromUrl),
  );
  const [openFilter, setOpenFilter] = useState<OpenFilter>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(10);

  const [articleRows, setArticleRows] = useState<AdminStoryRow[]>([]);
  const [blogRows, setBlogRows] = useState<AdminStoryRow[]>([]);
  const [podcastRows, setPodcastRows] = useState<AdminStoryRow[]>([]);
  /** Server-reported total for Article / Written Story; unused for Podcast. */
  const [listTotal, setListTotal] = useState(0);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [categoryOptions, setCategoryOptions] = useState<readonly string[]>(
    WRITTEN_STORY_CATEGORIES,
  );

  useEffect(() => {
    let cancelled = false;
    void getWrittenStoryCategoryNames().then((names) => {
      if (!cancelled && names.length > 0) {
        setCategoryOptions(names);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  /** Keep Content Type in sync when returning via breadcrumb / browser back. */
  useEffect(() => {
    if (contentTypeFromUrlRef.current === contentTypeFromUrl) return;
    contentTypeFromUrlRef.current = contentTypeFromUrl;
    setFilters((prev) => ({ ...prev, contentType: [contentTypeFromUrl] }));
    setCurrentPage(1);
  }, [contentTypeFromUrl]);

  const includeArticles = shouldIncludeArticles(filters);
  const includeWritten = shouldIncludeWrittenStories(filters);
  const includePodcast = shouldIncludePodcasts(filters);

  const loadArticles = useCallback(async () => {
    if (!includeArticles) {
      setArticleRows([]);
      return;
    }

    setListLoading(true);
    setListError(null);
    setBlogRows([]);
    setPodcastRows([]);

    try {
      const categoryName =
        filters.category.length === 1 ? filters.category[0] : undefined;
      const articleStatus = adminStatusToArticleStatus(filters.status);
      const result = await fetchMyArticles({
        page: currentPage,
        offset: pageSize,
        category_name: categoryName,
        article_status: articleStatus,
      });
      const rows = result.data
        .map(mapArticleToAdminStoryRow)
        .filter((row): row is NonNullable<typeof row> => row != null);
      setArticleRows(rows);
      setListTotal(result.meta.total);
    } catch (error) {
      setArticleRows([]);
      setListTotal(0);
      setListError(
        error instanceof Error ? error.message : "Failed to load articles.",
      );
    } finally {
      setListLoading(false);
    }
  }, [
    includeArticles,
    filters.category,
    filters.status,
    currentPage,
    pageSize,
  ]);

  const loadBlogs = useCallback(async () => {
    if (!includeWritten) {
      setBlogRows([]);
      return;
    }

    if (!authorUserId) {
      setBlogRows([]);
      setListTotal(0);
      return;
    }

    setListLoading(true);
    setListError(null);
    setArticleRows([]);
    setPodcastRows([]);

    try {
      const categoryName =
        filters.category.length === 1 ? filters.category[0] : undefined;
      const blogStatuses = adminStatusToBlogStatuses(filters.status);
      const result = await fetchBlogModerationList({
        page: currentPage,
        offset: pageSize,
        blog_status: blogStatuses,
        category_name: categoryName ?? "",
        blog_title: "",
        posted_date: "",
        category_id: "",
        author_name: "",
        blog_post_code: "",
        author_country: "",
        author_user_mbp_id: "",
        author_user_id: authorUserId,
      });
      setBlogRows(mapBlogsToAdminStoryRows(result.blogs));
      setListTotal(result.total);
    } catch (error) {
      setBlogRows([]);
      setListTotal(0);
      setListError(
        error instanceof Error
          ? error.message
          : "Failed to load written stories.",
      );
    } finally {
      setListLoading(false);
    }
  }, [
    includeWritten,
    authorUserId,
    filters.category,
    filters.status,
    currentPage,
    pageSize,
  ]);

  const loadPodcasts = useCallback(async () => {
    if (!includePodcast) {
      setPodcastRows([]);
      return;
    }

    setListLoading(true);
    setListError(null);
    setArticleRows([]);
    setBlogRows([]);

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
      setListTotal(rows.length);
    } catch (error) {
      setPodcastRows([]);
      setListTotal(0);
      setListError(
        error instanceof Error ? error.message : "Failed to load podcasts.",
      );
    } finally {
      setListLoading(false);
    }
  }, [includePodcast]);

  useEffect(() => {
    void loadArticles();
  }, [loadArticles]);

  useEffect(() => {
    void loadBlogs();
  }, [loadBlogs]);

  useEffect(() => {
    void loadPodcasts();
  }, [loadPodcasts]);

  /** Active content-type rows only (single type at a time). */
  const activeRows = useMemo(() => {
    const rows: AdminStoryRow[] = [];
    if (includeArticles) rows.push(...articleRows);
    else if (includeWritten) rows.push(...blogRows);
    else if (includePodcast) rows.push(...podcastRows);

    return rows
      .filter((row) => matchesFilters(row, filters))
      .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
  }, [
    includeArticles,
    includeWritten,
    includePodcast,
    articleRows,
    blogRows,
    podcastRows,
    filters,
  ]);

  const totalItems = includePodcast ? activeRows.length : listTotal;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize) || 1);
  const safePage = Math.min(currentPage, totalPages);

  const pageRows = useMemo(() => {
    if (includePodcast) {
      const rangeStart = (safePage - 1) * pageSize;
      return activeRows.slice(rangeStart, rangeStart + pageSize);
    }
    // Article / Written Story: API already returned the current page.
    return activeRows;
  }, [includePodcast, activeRows, safePage, pageSize]);

  const visiblePages = getVisiblePages(safePage, totalPages);

  async function duplicateStory(row: AdminStoryRow) {
    if (row.type !== "Article" && row.type !== "Written Story") return;

    setActionMessage(null);
    setActionError(null);
    setDuplicatingId(row.id);

    try {
      if (row.type === "Article") {
        const sourceId =
          row.id?.trim() ||
          (row.articleId != null ? String(row.articleId) : "");
        if (!sourceId) {
          setActionError("Cannot duplicate: article id is missing.");
          return;
        }

        const article = await getArticle(sourceId);
        const payload = mapArticleApiToCreatePayload(article, {
          articleStatus: 4,
          useTodayPostedDate: true,
        });
        await createArticle(payload);
        setActionMessage(`Draft copy created for “${row.title}”.`);
        await loadArticles();
        return;
      }

      const raw = row.id?.trim() ?? "";
      const blogId = raw.startsWith("written-")
        ? raw.slice("written-".length)
        : raw;
      if (!blogId) {
        setActionError("Cannot duplicate: blog id is missing.");
        return;
      }

      const details = await fetchWrittenStoryDetails(blogId);
      if (!details?.blog) {
        throw new Error("Failed to load written story for duplicate.");
      }

      const payload = mapBlogApiToCreatePayload(details.blog, {
        blogStatus: 4,
        useTodayPostedDate: true,
      });
      await postBlog(payload);
      setActionMessage(`Draft copy created for “${row.title}”.`);
      await loadBlogs();
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "Failed to duplicate story.",
      );
    } finally {
      setDuplicatingId(null);
    }
  }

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
      if (event.key === "Escape") setOpenFilter(null);
    }

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  function updateFilter<K extends "dateFrom" | "dateTo">(
    key: K,
    value: FiltersState[K],
  ) {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setCurrentPage(1);
  }

  function toggleFilter(key: FilterKey, value: string) {
    if (key === "contentType") {
      // Exclusive single-select; never allow empty (no All fan-out).
      setFilters((prev) => {
        if (prev.contentType.length === 1 && prev.contentType[0] === value) {
          return prev;
        }
        return { ...prev, contentType: [value] };
      });

      if (
        !(filters.contentType.length === 1 && filters.contentType[0] === value)
      ) {
        const typeParam = adminContentTypeToQueryParam(value);
        const params = new URLSearchParams(searchParams.toString());
        if (typeParam) {
          params.set("type", typeParam);
        } else {
          params.delete("type");
        }
        const query = params.toString();
        router.replace(query ? `${pathname}?${query}` : pathname);
        setCurrentPage(1);
      }
      return;
    }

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

  return (
    <div className={`ux4g-container-fluid ${styles.page}`}>
      <div className={`ux4g-container-fluid ${styles.inner}`}>
        <nav
          className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.breadcrumb}`}
          aria-label="Breadcrumb"
        >
          <Link href={SUCCESS_STORIES_HOME_HREF} className="ux4g-text-primary">
            Success Stories
          </Link>
          <span aria-hidden="true">/</span>
          <span className={styles.breadcrumbCurrent}>My Stories</span>
        </nav>

        <header className={styles.header}>
          <h1
            id={titleId}
            className={`ux4g-text ux4g-fs-28 ux4g-fw-semibold ux4g-lh-32 ${styles.title}`}
          >
            My Stories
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
                open={openFilter === "contentType"}
                onOpen={toggleOpenFilter}
                onToggle={toggleFilter}
              />
              <MultiSelectFilter
                filterKey="category"
                label="Category"
                options={categoryOptions}
                selected={filters.category}
                open={openFilter === "category"}
                onOpen={toggleOpenFilter}
                onToggle={toggleFilter}
              />
              <MultiSelectFilter
                filterKey="status"
                label="Status"
                options={ADMIN_STATUSES}
                selected={filters.status}
                open={openFilter === "status"}
                onOpen={toggleOpenFilter}
                onToggle={toggleFilter}
              />
              <DateRangeFilter
                dateFrom={filters.dateFrom}
                dateTo={filters.dateTo}
                open={openFilter === "dateRange"}
                onOpen={() => toggleOpenFilter("dateRange")}
                onChange={updateFilter}
              />
            </div>

            <button
              type="button"
              className={`ux4g-btn ux4g-btn-primary ux4g-btn-md open-modal-btn ${styles.createBtn}`}
              data-modal-target={CREATE_STORY_MODAL_ID}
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

          {actionMessage ? (
            <Toast
              message={actionMessage}
              duration={3000}
              onClose={() => setActionMessage(null)}
            />
          ) : null}
          {actionError ? (
            <p
              className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.actionError}`}
              role="alert"
            >
              {actionError}
            </p>
          ) : null}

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
                  {listLoading && pageRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={10}
                        className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.emptyState}`}
                      >
                        Loading stories…
                      </td>
                    </tr>
                  ) : listError && pageRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={10}
                        className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.emptyState}`}
                        role="alert"
                      >
                        {listError}
                      </td>
                    </tr>
                  ) : pageRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={10}
                        className={`ux4g-text ux4g-fs-14 ux4g-lh-20 ${styles.emptyState}`}
                      >
                        No stories match the selected filters.
                      </td>
                    </tr>
                  ) : (
                    pageRows.map((row, index) => {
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
                              title={row.title}
                            >
                              {row.title}
                            </span>
                          </td>
                          <td
                            className="ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20"
                            title={row.type}
                          >
                            {row.type}
                          </td>
                          <td
                            className="ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20"
                            title={row.category}
                          >
                            {row.category}
                          </td>
                          <td
                            className="ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20"
                            title={row.createdBy}
                          >
                            {row.createdBy}
                          </td>
                          <td
                            className="ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20"
                            title={row.dateCreated}
                          >
                            {row.dateCreated}
                          </td>
                          <td title={row.status}>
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
                              {row.type === "Article" ||
                              row.type === "Written Story" ? (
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
                                    void duplicateStory(row);
                                  }}
                                >
                                  <DuplicateIcon />
                                </button>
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
                                <Link
                                  href={storyEditHref(row) ?? "#"}
                                  className="ux4g-icon-btn ux4g-icon-btn-outline-primary ux4g-icon-btn-sm"
                                  aria-label={`Edit ${row.title}`}
                                >
                                  <EditIcon />
                                </Link>
                              ) : (
                                <button
                                  type="button"
                                  className="ux4g-icon-btn ux4g-icon-btn-outline-primary ux4g-icon-btn-sm"
                                  aria-label={
                                    row.type === "Article" ||
                                    row.type === "Written Story"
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
                    onClick={() => setCurrentPage(Math.max(1, safePage - 1))}
                    disabled={safePage === 1}
                    aria-label="Previous page"
                  >
                    <ChevronLeftIcon />
                  </button>

                  {visiblePages.map((page, index) =>
                    page === "ellipsis" ? (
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
                          page === safePage ? "active" : ""
                        }`}
                        onClick={() => setCurrentPage(page)}
                        aria-label={`Page ${page}`}
                        aria-current={page === safePage ? "page" : undefined}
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
                    of {totalItems.toLocaleString("en-IN")} items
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
