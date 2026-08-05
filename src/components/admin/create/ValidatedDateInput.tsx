'use client';

import { useEffect, useRef, useState } from 'react';

import styles from './written-story.module.css';

const MAX_DATE = '2100-12-31';
const MAX_YEAR = 2100;
const ABSOLUTE_MIN_DATE = '1900-01-01';
const DATE_YEAR_MIN = 1900;

const WEEKDAY_LABELS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;
const MONTH_LABELS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

function getTodayIso(): string {
  const now = new Date();
  return toIsoDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

function toIsoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function isoToDisplay(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return '';
  const [year, month, day] = value.split('-');
  return `${day}/${month}/${year}`;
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
    year > MAX_YEAR ||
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

function resolveMinIso(futureOnly: boolean, minDate?: string): string {
  const today = getTodayIso();
  if (futureOnly) {
    if (minDate && /^\d{4}-\d{2}-\d{2}$/.test(minDate)) {
      return minDate > today ? minDate : today;
    }
    return today;
  }
  if (minDate && /^\d{4}-\d{2}-\d{2}$/.test(minDate)) return minDate;
  return ABSOLUTE_MIN_DATE;
}

function resolveMaxIso(maxDate?: string): string {
  if (maxDate && /^\d{4}-\d{2}-\d{2}$/.test(maxDate)) return maxDate;
  return MAX_DATE;
}

type ValidatedDateInputProps = {
  id: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  invalid?: boolean;
  describedBy?: string;
  /** Prevent opening the calendar / changing the value. */
  disabled?: boolean;
  /** Only allow today or future dates (default true for publish date). */
  futureOnly?: boolean;
  /** Absolute lower bound (ISO YYYY-MM-DD). Combined with futureOnly. */
  minDate?: string;
  /** Absolute upper bound (ISO YYYY-MM-DD). Defaults to 2100-12-31. */
  maxDate?: string;
  /** Extra class on the root wrapper (e.g. filter popup compact styling). */
  className?: string;
  /** Accessible name for the calendar trigger. */
  calendarLabel?: string;
  /**
   * Where the popover opens relative to the field.
   * `auto` flips above when there is not enough space below the viewport.
   * `top` pins the calendar top to the parent dialog / viewport (vertical top-align).
   */
  placement?: 'auto' | 'above' | 'below' | 'top';
};

function CalendarIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      width="18"
      height="18"
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="2.5"
        y="4"
        width="15"
        height="13"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path
        d="M2.5 8.5h15M6.5 2.5v3M13.5 2.5v3"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ChevronLeftIcon() {
  return (
    <svg viewBox="0 0 18 18" width="16" height="16" fill="none" aria-hidden>
      <path
        d="M11.25 4.5 6.75 9l4.5 4.5"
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
    <svg viewBox="0 0 18 18" width="16" height="16" fill="none" aria-hidden>
      <path
        d="M6.75 4.5 11.25 9l-4.5 4.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const CALENDAR_POPOVER_HEIGHT = 320;
const VIEWPORT_EDGE = 8;

type PopoverCoords = {
  top: number;
  left: number;
  width: number;
  openAbove: boolean;
};

function computePopoverCoords(
  anchor: DOMRect,
  placement: 'auto' | 'above' | 'below' | 'top',
  alignTopY?: number,
): PopoverCoords {
  const width = Math.min(Math.max(anchor.width, 260), 320);
  const left = Math.min(
    Math.max(VIEWPORT_EDGE, anchor.left),
    window.innerWidth - width - VIEWPORT_EDGE,
  );

  if (placement === 'top') {
    const maxTop =
      window.innerHeight - CALENDAR_POPOVER_HEIGHT - VIEWPORT_EDGE;
    const top = Math.min(
      Math.max(VIEWPORT_EDGE, alignTopY ?? VIEWPORT_EDGE),
      Math.max(VIEWPORT_EDGE, maxTop),
    );
    return { top, left, width, openAbove: false };
  }

  const spaceBelow = window.innerHeight - anchor.bottom;
  const spaceAbove = anchor.top;

  let openAbove: boolean;
  if (placement === 'above') openAbove = true;
  else if (placement === 'below') openAbove = false;
  else openAbove = spaceBelow < CALENDAR_POPOVER_HEIGHT && spaceAbove > spaceBelow;

  let top = openAbove
    ? anchor.top - CALENDAR_POPOVER_HEIGHT - 6
    : anchor.bottom + 6;

  const maxTop = window.innerHeight - CALENDAR_POPOVER_HEIGHT - VIEWPORT_EDGE;
  top = Math.min(Math.max(VIEWPORT_EDGE, top), Math.max(VIEWPORT_EDGE, maxTop));

  return { top, left, width, openAbove };
}

export function ValidatedDateInput({
  id,
  value,
  onChange,
  required,
  invalid,
  describedBy,
  disabled = false,
  futureOnly = true,
  minDate,
  maxDate,
  className,
  calendarLabel = 'Open calendar',
  placement = 'auto',
}: ValidatedDateInputProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [popoverCoords, setPopoverCoords] = useState<PopoverCoords | null>(
    null,
  );
  const minIso = resolveMinIso(futureOnly, minDate);
  const maxIso = resolveMaxIso(maxDate);
  const display = isoToDisplay(value);

  const seed = parseIso(value) ?? parseIso(getTodayIso())!;
  const [viewYear, setViewYear] = useState(seed.year);
  const [viewMonth, setViewMonth] = useState(seed.month);

  function updatePopoverPosition() {
    if (!rootRef.current) return;
    const dialog = rootRef.current.closest('[role="dialog"]');
    const alignTopY = dialog
      ? dialog.getBoundingClientRect().top + 12
      : VIEWPORT_EDGE;
    setPopoverCoords(
      computePopoverCoords(
        rootRef.current.getBoundingClientRect(),
        placement,
        alignTopY,
      ),
    );
  }

  function openCalendar() {
    if (disabled) return;
    const next = parseIso(value) ?? parseIso(getTodayIso())!;
    setViewYear(next.year);
    setViewMonth(next.month);
    updatePopoverPosition();
    setCalendarOpen(true);
  }

  function closeCalendar() {
    setCalendarOpen(false);
    setPopoverCoords(null);
  }

  useEffect(() => {
    if (!calendarOpen) return;
    if (disabled) {
      closeCalendar();
      return;
    }

    function onPointerDown(event: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        closeCalendar();
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      closeCalendar();
    }

    function onReposition() {
      if (!rootRef.current) return;
      const dialog = rootRef.current.closest('[role="dialog"]');
      const alignTopY = dialog
        ? dialog.getBoundingClientRect().top + 12
        : VIEWPORT_EDGE;
      setPopoverCoords(
        computePopoverCoords(
          rootRef.current.getBoundingClientRect(),
          placement,
          alignTopY,
        ),
      );
    }

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onReposition);
    window.addEventListener('scroll', onReposition, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onReposition);
      window.removeEventListener('scroll', onReposition, true);
    };
  }, [calendarOpen, placement, disabled]);

  function shiftMonth(delta: number) {
    const date = new Date(viewYear, viewMonth - 1 + delta, 1);
    const nextYear = date.getFullYear();
    if (nextYear < DATE_YEAR_MIN || nextYear > MAX_YEAR) return;
    setViewYear(nextYear);
    setViewMonth(date.getMonth() + 1);
  }

  function selectDay(day: number) {
    const iso = toIsoDate(viewYear, viewMonth, day);
    if (!isIsoInRange(iso, minIso, maxIso)) return;
    onChange(iso);
    closeCalendar();
  }

  function selectToday() {
    const iso = getTodayIso();
    if (!isIsoInRange(iso, minIso, maxIso)) return;
    onChange(iso);
    closeCalendar();
  }

  function clearDate() {
    onChange('');
    closeCalendar();
  }

  const cells = buildMonthCells(viewYear, viewMonth);
  const today = getTodayIso();
  const canGoPrev = !(viewYear === DATE_YEAR_MIN && viewMonth === 1);
  const canGoNext = !(viewYear === MAX_YEAR && viewMonth === 12);

  return (
    <div
      ref={rootRef}
      className={`${styles.validatedDate}${className ? ` ${className}` : ''}`}
    >
      <div
        className={`ux4g-input ${styles.validatedDateInput}${
          invalid ? ` ${styles.inputInvalid}` : ''
        }${calendarOpen ? ` ${styles.validatedDateInputOpen}` : ''}${
          disabled ? ` ${styles.validatedDateInputDisabled}` : ''
        }`}
        onClick={() => {
          if (disabled) return;
          if (calendarOpen) closeCalendar();
          else openCalendar();
        }}
        onKeyDown={(event) => {
          if (disabled) return;
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            if (calendarOpen) closeCalendar();
            else openCalendar();
          }
        }}
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled || undefined}
        aria-expanded={calendarOpen}
        aria-haspopup="dialog"
        aria-label={`Publish date, ${display || 'not set'}. Activate to open calendar.`}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
      >
        <input
          id={id}
          className={`ux4g-input-input ${styles.validatedDateField}`}
          type="text"
          readOnly
          disabled={disabled}
          placeholder="dd/mm/yyyy"
          autoComplete="off"
          value={display}
          required={required}
          tabIndex={-1}
        />
        <div className={`ux4g-input-actions ${styles.validatedDateActions}`}>
          <button
            type="button"
            className={`ux4g-icon-btn ux4g-icon-btn-sm ${styles.validatedDateCalendarBtn}`}
            aria-label={calendarLabel}
            tabIndex={-1}
            disabled={disabled}
            onClick={(event) => {
              event.stopPropagation();
              if (disabled) return;
              if (calendarOpen) closeCalendar();
              else openCalendar();
            }}
          >
            <CalendarIcon />
          </button>
        </div>
      </div>

      {calendarOpen && popoverCoords ? (
        <div
          className={styles.calendarPopover}
          role="dialog"
          aria-label="Choose date"
          style={{
            top: popoverCoords.top,
            left: popoverCoords.left,
            width: popoverCoords.width,
          }}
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
              const disabled = !isIsoInRange(iso, minIso, maxIso);
              const selected = value === iso;
              const isToday = today === iso;
              return (
                <button
                  key={iso}
                  type="button"
                  className={`${styles.calendarDay}${
                    selected ? ` ${styles.calendarDaySelected}` : ''
                  }${isToday && !selected ? ` ${styles.calendarDayToday}` : ''}`}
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
              disabled={!isIsoInRange(today, minIso, maxIso)}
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
