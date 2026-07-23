'use client';

import { useRef, useState } from 'react';

import styles from './written-story.module.css';

const MAX_DATE = '2100-12-31';
const MAX_YEAR = 2100;
const ABSOLUTE_MIN_DATE = '1900-01-01';

function getTodayIso(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

type ValidatedDateInputProps = {
  id: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  invalid?: boolean;
  describedBy?: string;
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

function daysInMonth(month: number, year: number): number {
  return new Date(year, month, 0).getDate();
}

function isoToDisplay(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return '';
  const [year, month, day] = value.split('-');
  return `${day}/${month}/${year}`;
}

function displayToIso(
  value: string,
  minIso: string,
  maxIso: string,
): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!match) return null;

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (
    year < 1900 ||
    year > MAX_YEAR ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > daysInMonth(month, year)
  ) {
    return null;
  }

  const iso = `${match[3]}-${match[2]}-${match[1]}`;
  if (iso < minIso || iso > maxIso) return null;
  return iso;
}

/**
 * Mask to dd/mm/yyyy while typing:
 * - Day 1–31, month 1–12 only (rejects 33/33, 22/22, etc.)
 * - Ambiguous first digits stay single (day 0–3, month 0–1) so "23" works
 * - Unambiguous first digits pad (day 4–9 → 0X, month 2–9 → 0X)
 * - If a 2nd digit would make an invalid day/month, pad the 1st digit
 *   with 0 and use that key for the next segment (e.g. 3+3 → 03/03)
 * - Year digits must be able to form a year in [minYear, maxYear]
 */
function isValidYearPrefix(
  prefix: string,
  minYear: number,
  maxYear: number,
): boolean {
  if (!prefix) return true;
  const low = Number(prefix.padEnd(4, '0'));
  const high = Number(prefix.padEnd(4, '9'));
  return high >= minYear && low <= maxYear;
}

function formatDateTyping(
  raw: string,
  minYear: number,
  maxYear: number = MAX_YEAR,
): string {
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
      // e.g. "3"+"3" → pad day to 03, reuse digit for month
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
    const yearHint = year.length === 4 ? Number(year) : new Date().getFullYear();
    const maxDay = daysInMonth(Number(month), yearHint);
    if (Number(day) > maxDay) day = String(maxDay).padStart(2, '0');
  }

  while (index < input.length && year.length < 4) {
    const digit = input[index];
    index += 1;
    if (digit < '0' || digit > '9') continue;
    const candidate = `${year}${digit}`;
    if (isValidYearPrefix(candidate, minYear, maxYear)) {
      year = candidate;
    }
  }

  if (day.length === 2 && month.length === 2 && year.length === 4) {
    const maxDay = daysInMonth(Number(month), Number(year));
    if (Number(day) > maxDay) day = String(maxDay).padStart(2, '0');
  }

  if (year.length > 0) return `${day}/${month}/${year}`;
  if (month.length > 0) return `${day}/${month}`;
  return day;
}

function resolveMinIso(futureOnly: boolean, minDate?: string): string {
  const base = futureOnly ? getTodayIso() : ABSOLUTE_MIN_DATE;
  if (minDate && /^\d{4}-\d{2}-\d{2}$/.test(minDate)) {
    return minDate > base ? minDate : base;
  }
  return base;
}

function resolveMaxIso(maxDate?: string): string {
  if (maxDate && /^\d{4}-\d{2}-\d{2}$/.test(maxDate) && maxDate < MAX_DATE) {
    return maxDate;
  }
  return MAX_DATE;
}

export function ValidatedDateInput({
  id,
  value,
  onChange,
  required,
  invalid,
  describedBy,
  futureOnly = true,
  minDate,
  maxDate,
  className,
  calendarLabel = 'Open calendar',
}: ValidatedDateInputProps) {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState('');
  /** Keep incomplete drafts visible after blur instead of snapping to stale ISO. */
  const [keepDraft, setKeepDraft] = useState(false);
  const pickerRef = useRef<HTMLInputElement>(null);
  const minIso = resolveMinIso(futureOnly, minDate);
  const maxIso = resolveMaxIso(maxDate);
  const minYear = Number(minIso.slice(0, 4));
  const maxYear = Number(maxIso.slice(0, 4));
  const displayValue = focused || keepDraft ? draft : isoToDisplay(value);
  const invalidDraft =
    (focused || keepDraft) &&
    draft.length > 0 &&
    displayToIso(draft, minIso, maxIso) === null;

  function openPicker() {
    const picker = pickerRef.current;
    if (!picker) return;

    try {
      if (typeof picker.showPicker === 'function') picker.showPicker();
      else picker.click();
    } catch {
      picker.click();
    }
  }

  function commitPickerValue(next: string) {
    if (!next) {
      onChange('');
      setDraft('');
      setKeepDraft(false);
      return;
    }
    if (next < minIso || next > maxIso) return;
    onChange(next);
    setDraft(isoToDisplay(next));
    setKeepDraft(false);
  }

  return (
    <div
      className={`ux4g-input ${styles.validatedDate}${
        invalid || invalidDraft ? ` ${styles.inputInvalid}` : ''
      }${className ? ` ${className}` : ''}`}
    >
      <input
        id={id}
        className="ux4g-input-input"
        type="text"
        inputMode="numeric"
        placeholder="dd/mm/yyyy"
        autoComplete="off"
        maxLength={10}
        value={displayValue}
        required={required}
        aria-invalid={invalid || invalidDraft || undefined}
        aria-describedby={describedBy}
        onFocus={() => {
          setFocused(true);
          setKeepDraft(false);
          setDraft(keepDraft ? draft : isoToDisplay(value));
        }}
        onChange={(event) => {
          const next = formatDateTyping(event.target.value, minYear, maxYear);
          setDraft(next);
          setKeepDraft(false);
          if (!next) onChange('');
          else {
            const iso = displayToIso(next, minIso, maxIso);
            if (iso) onChange(iso);
          }
        }}
        onBlur={() => {
          const iso = displayToIso(draft, minIso, maxIso);
          if (iso) {
            onChange(iso);
            setKeepDraft(false);
            setDraft('');
          } else if (!draft) {
            onChange('');
            setKeepDraft(false);
            setDraft('');
          } else {
            // Incomplete / invalid — keep showing what the user typed.
            setKeepDraft(true);
          }
          setFocused(false);
        }}
      />

      <div className="ux4g-input-actions">
        <button
          type="button"
          className="ux4g-icon-btn ux4g-icon-btn-sm"
          aria-label={calendarLabel}
          onClick={openPicker}
        >
          <CalendarIcon />
        </button>
      </div>

      <input
        ref={pickerRef}
        className={styles.validatedDatePicker}
        type="date"
        value={value}
        min={minIso}
        max={maxIso}
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => commitPickerValue(event.target.value)}
      />
    </div>
  );
}
