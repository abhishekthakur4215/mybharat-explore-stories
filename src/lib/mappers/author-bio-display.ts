/** Whether `author_bio` should render on detail pages (filters copy-paste of full body). */
export function resolveAuthorBioForDisplay(
  rawBio: string | undefined | null,
  bodyPlain: string,
  summaryPlain = '',
): string | undefined {
  const bio = String(rawBio ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!bio || bio.length > 480) return undefined;

  const body = bodyPlain
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  const summary = summaryPlain.replace(/\s+/g, ' ').trim().toLowerCase();
  const normalized = bio.toLowerCase();

  if (normalized === body || normalized === summary) return undefined;
  if (bio.length > 120 && body.startsWith(normalized.slice(0, 120))) {
    return undefined;
  }

  return bio;
}
