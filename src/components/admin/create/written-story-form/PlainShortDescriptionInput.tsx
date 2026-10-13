'use client';

import {
  createSanitizedChangeHandler,
  createSanitizedPasteHandler,
} from '@/lib/form/sanitizedTextHandlers';

import styles from '../written-story.module.css';

/**
 * Length shown in the counter. A trailing run of whitespace counts as a single
 * character while it is still at the end, so holding spacebar after a sentence
 * doesn't inflate the count. Once a non-space character follows, those spaces
 * are no longer trailing and count in full. Interior spaces always count.
 */
function countedLength(value: string): number {
  const trailing = value.length - value.replace(/\s+$/, '').length;
  if (trailing <= 1) return value.length;
  return value.length - trailing + 1;
}

type PlainShortDescriptionInputProps = {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  maxLength?: number;
  invalid?: boolean;
  required?: boolean;
  describedBy?: string;
  ariaLabel?: string;
  singleLine?: boolean;
  showCounter?: boolean;
  rows?: number;
};

export function PlainShortDescriptionInput({
  id,
  value,
  onChange,
  placeholder,
  maxLength,
  invalid = false,
  required,
  describedBy,
  ariaLabel,
  singleLine = false,
  showCounter = true,
  rows = 4,
}: PlainShortDescriptionInputProps) {
  const textMode = singleLine ? 'singleLine' : 'multiLine';
  // Keep spaces intact while typing — space runs are collapsed only when the
  // value is normalized for the API on submit. Collapsing live breaks typing
  // a space between words and makes the cursor jump.
  const handleChange = createSanitizedChangeHandler(onChange, {
    getValue: () => value,
    mode: textMode,
    maxLength,
    collapseSpaces: false,
  });
  const handlePaste = createSanitizedPasteHandler(value, onChange, {
    mode: textMode,
    maxLength,
    collapseSpaces: false,
  });

  if (singleLine) {
    return (
      <div
        className={`ux4g-input ${styles.insideBoxInputWrapper} ${
          invalid ? styles.inputInvalid : ''
        }`}
      >
        <input
          id={id}
          className="ux4g-input-input"
          value={value}
          onChange={handleChange}
          onPaste={handlePaste}
          placeholder={placeholder}
          maxLength={maxLength}
          required={required}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          aria-label={ariaLabel}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
        />
        {showCounter && maxLength ? (
          <span
            className={`${styles.insideBoxCounterInput} ${
              countedLength(value) >= maxLength ? styles.counterReached : ''
            }`}
          >
            {countedLength(value)}/{maxLength}
          </span>
        ) : null}
      </div>
    );
  }

  const plainLength = countedLength(value);

  return (
    <div
      className={`ux4g-textarea ux4g-textarea-sm ${styles.textareaShell} ${
        invalid ? 'ux4g-textarea-error' : ''
      }`}
    >
      <textarea
        id={id}
        className="ux4g-textarea-input"
        value={value}
        onChange={handleChange}
        onPaste={handlePaste}
        placeholder={placeholder}
        maxLength={maxLength}
        required={required}
        rows={rows}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        aria-label={ariaLabel}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
      />
      {showCounter && maxLength ? (
        <span
          className={`${styles.insideBoxCounterTextarea} ${
            plainLength >= maxLength ? styles.counterReached : ''
          }`}
        >
          {plainLength}/{maxLength}
        </span>
      ) : null}
    </div>
  );
}
