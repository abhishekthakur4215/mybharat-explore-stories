/** First non-empty string after trim (skips null/undefined/blank). */
export function firstString(
  ...values: Array<string | number | null | undefined>
): string {
  for (const value of values) {
    if (value === undefined || value === null) continue;
    const text = String(value).trim();
    if (text) return text;
  }
  return '';
}

/** Alias — same behavior as `firstString`. */
export const firstNonEmpty = firstString;
