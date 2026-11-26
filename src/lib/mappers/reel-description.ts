/**
 * Reel short + long description helpers.
 * Backend primarily stores `description`; when both are present we pack as
 * `short\n\nlong` (same pattern as podcasts) and also send `long_description`
 * when the API supports it.
 */

export function packReelDescription(
  shortDescription: string,
  longDescription: string,
): string {
  const short = shortDescription.trim();
  const long = longDescription.trim();
  if (!long) return short;
  if (!short) return long;
  return `${short}\n\n${long}`;
}

export function unpackReelDescription(
  raw: string | null | undefined,
  longDescriptionField?: string | null,
): { shortDescription: string; longDescription: string } {
  const fromField = String(longDescriptionField ?? '').trim();
  const text = String(raw ?? '').trim();

  if (fromField) {
    // Prefer explicit long_description; description is the short card blurb.
    // If description was previously packed as short\\n\\nplain, keep only the short part.
    if (text.includes('\n\n')) {
      const [first] = text.split(/\n\n+/);
      return {
        shortDescription: first.trim(),
        longDescription: fromField,
      };
    }
    return {
      shortDescription: text,
      longDescription: fromField,
    };
  }

  if (!text) {
    return { shortDescription: '', longDescription: '' };
  }

  if (!text.includes('\n\n')) {
    return { shortDescription: text, longDescription: '' };
  }

  const [first, ...rest] = text.split(/\n\n+/);
  return {
    shortDescription: first.trim(),
    longDescription: rest.join('\n\n').trim(),
  };
}

export function longDescriptionToBodyParagraphs(longDescription: string): string[] {
  const text = longDescription.trim();
  if (!text) return [];
  return text
    .split(/\n\n+/)
    .map((part) => part.trim())
    .filter(Boolean);
}
