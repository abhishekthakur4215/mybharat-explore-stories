"use client";

import clsx from "clsx";

import { sanitizeInput } from "@/utils/sanitizeBlogHtml";

import styles from "../ui-shared.module.css";

type TextInputProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  type?: React.HTMLInputTypeAttribute;
  variant?: "bordered" | "underline";
  minLength?: number;
  maxLength?: number;
  showCounter?: boolean;
  counterType?: "DEFAULT" | "MAX_ONLY";
  onBlur?: () => void;
  error?: string;
  tooltip?: React.ReactNode;
};

export default function TextInput({
  label,
  value,
  onChange,
  placeholder,
  required = false,
  type = "text",
  maxLength,
  showCounter = false,
  counterType = "DEFAULT",
  onBlur,
  error,
  tooltip,
}: TextInputProps) {
  return (
    <div className={styles.field}>
      {label ? (
        <label
          className={`ux4g-text ux4g-fs-14 ux4g-fw-medium ux4g-lh-20 ${styles.labelRow}`}
        >
          {label}
          {required && <span className={styles.required}>*</span>}
          {tooltip}
        </label>
      ) : null}

      <div className={clsx("ux4g-input", error && styles.inputInvalid)}>
        <input
          autoComplete="new-password"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          type={type}
          value={value}
          maxLength={maxLength}
          placeholder={placeholder}
          onChange={(e) => {
            const sanitizedValue = sanitizeInput(e.target.value);
            onChange(sanitizedValue);
          }}
          onBlur={onBlur}
          className="ux4g-input-input"
          aria-invalid={Boolean(error)}
        />
      </div>

      {showCounter && maxLength ? (
        <span className={styles.counter}>
          {counterType === "MAX_ONLY"
            ? maxLength
            : `${value?.length || 0}/${maxLength}`}
        </span>
      ) : null}

      {error ? <p className={styles.errorText}>{error}</p> : null}
    </div>
  );
}
