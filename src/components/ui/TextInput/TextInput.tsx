"use client";

import { sanitizeInput } from "@/utils/sanitizeBlogHtml";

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
  variant = "bordered",
  maxLength,
  showCounter = false,
  counterType = "DEFAULT",
  onBlur,
  error,
  tooltip,
}: TextInputProps) {
  const baseInput = "w-full text-sm pb-2 outline-none bg-transparent";

  const variantInput =
    variant === "bordered"
      ? "rounded-md border border-gray-400 px-3 py-2 text-sm focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
      : // underline
        "border-b border-gray-400 px-0 focus:border-primary";

  const labelClass =
    variant === "underline"
      ? "text-sm font-medium text-blue"
      : "text-sm font-medium";

  return (
    <div className="w-full">
      {/* Label */}
      <label className={`flex items-center gap-1 ${labelClass}`}>
        {label}
        {required && <span className="text-red-500">*</span>}
        {tooltip && tooltip}
      </label>

      {/* Input */}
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
          // Strip `<>` for fields using TextInput; backend must still parameterize queries.
          const sanitizedValue = sanitizeInput(e.target.value);
          onChange(sanitizedValue);
        }}
        onBlur={onBlur}
        className={`
    ${baseInput} 
    ${variantInput}
    ${
      error
        ? "border-red-500 focus:border-red-500 focus:ring-1 focus:ring-red-500"
        : ""
    }
  `}
      />

      {/* Counter */}
      {showCounter && maxLength && (
        <span className="text-xs text-gray-400 flex justify-end">
          {counterType === "MAX_ONLY"
            ? maxLength
            : `${value?.length || 0}/${maxLength}`}
        </span>
      )}

      {/* Error message */}
      {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
    </div>
  );
}
