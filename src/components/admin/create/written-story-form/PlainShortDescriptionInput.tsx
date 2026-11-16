'use client';

import {
  createSanitizedChangeHandler,
  createSanitizedPasteHandler,
} from '@/lib/form/sanitizedTextHandlers';

import styles from '../written-story.module.css';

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
  const handleChange = createSanitizedChangeHandler(onChange, {
    getValue: () => value,
    mode: textMode,
    maxLength,
  });
  const handlePaste = createSanitizedPasteHandler(value, onChange, {
    mode: textMode,
    maxLength,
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
              value.length >= maxLength ? styles.counterReached : ''
            }`}
          >
            {value.length}/{maxLength}
          </span>
        ) : null}
      </div>
    );
  }

  const plainLength = value.length;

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
