"use client";

import { useEffect, useId, useRef, useState } from "react";

import type { FilterKey } from "./management-helpers";
import {
  CalendarIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from "./AdminIcons";
import styles from "./admin-management.module.css";

type MultiSelectFilterProps = {
  filterKey: FilterKey;
  label: string;
  options: readonly string[];
  /** Optional display text per option value (value stays unchanged). */
  optionLabels?: Readonly<Record<string, string>>;
  selected: string[];
  open: boolean;
  /** Single-select menus use tab-style highlight instead of checkboxes. */
  selectionMode?: "single" | "multi";
  onOpen: (key: FilterKey) => void;
  onToggle: (key: FilterKey, value: string) => void;
};

export function MultiSelectFilter({
  filterKey,
  label,
  options,
  optionLabels,
  selected,
  open,
  selectionMode = "multi",
  onOpen,
  onToggle,
}: MultiSelectFilterProps) {
  const menuId = useId();
  const visibleOptions = options.filter((option) => option !== "All");
  const isSingleSelect = selectionMode === "single";
  const displayLabel = (value: string) => optionLabels?.[value] ?? value;
  const buttonLabel =
    selected.length === 0
      ? label
      : selected.length === 1
        ? displayLabel(selected[0])
        : `${label} (${selected.length})`;

  return (
    <div className={styles.filterControl}>
      <button
        type="button"
        className={`ux4g-btn ux4g-btn-outline-primary ux4g-btn-md ${styles.filterButton} ${
          open || selected.length > 0 ? styles.filterButtonActive : ""
        } ${open ? styles.filterButtonOpen : ""}`}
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
          role="listbox"
          aria-label={label}
        >
          {visibleOptions.map((option) => {
            const isSelected = selected.includes(option);
            return (
              <div
                key={option}
                role="option"
                aria-selected={isSelected}
                tabIndex={0}
                className={`${styles.filterOption} ${
                  isSelected ? styles.filterOptionSelected : ""
                }`}
                onClick={() => onToggle(filterKey, option)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onToggle(filterKey, option);
                  }
                }}
              >
                {!isSingleSelect ? (
                  <span
                    className={`${styles.filterCheckboxBox} ${
                      isSelected ? styles.filterCheckboxBoxChecked : ""
                    }`}
                    aria-hidden="true"
                  >
                    {isSelected ? (
                      <svg
                        viewBox="0 0 12 10"
                        width="11"
                        height="9"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path
                          d="M1.5 5.2l3 3 6-6.4"
                          stroke="#fff"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    ) : null}
                  </span>
                ) : null}
                <span className={styles.filterOptionLabel}>{displayLabel(option)}</span>
              </div>
            );
          })}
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

/** Smaller of two ISO date strings (ISO dates compare lexicographically). */
function earlierIso(a: string, b: string): string {
  return a <= b ? a : b;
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

export function DateRangeFilter({
  dateFrom,
  dateTo,
  open,
  onOpen,
  onChange,
}: DateRangeFilterProps) {
  const menuId = useId();
  const hasValue = Boolean(dateFrom || dateTo);
  const today = todayIso();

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
            // Posted dates can't be in the future, so cap at today.
            maxIso={earlierIso(dateTo || today, today)}
            onChange={(value) => onChange("dateFrom", value)}
          />
          <DateTextField
            label="To"
            isoValue={dateTo}
            minIso={dateFrom || DATE_INPUT_MIN}
            // Posted dates can't be in the future, so cap at today.
            maxIso={today}
            onChange={(value) => onChange("dateTo", value)}
          />
        </div>
      ) : null}
    </div>
  );
}
