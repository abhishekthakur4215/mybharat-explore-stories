import { stripHtmlText } from '@/lib/validation/written-story';

export function stripHtmlImages(html: string): string {
  return String(html ?? '').replace(/<img\b[^>]*>/gi, '');
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/** Flatten HTML to a single paragraph, truncated to `maxLength` plain text. */
export function toTruncatedParagraph(html: string, maxLength?: number): string {
  const plain = stripHtmlText(html);
  if (!plain) return '';
  const next = maxLength ? plain.slice(0, maxLength) : plain;
  return `<p>${escapeXml(next)}</p>`;
}

/** Make HTML safe to `setContent` under maxLength / no-image editor guards. */
export function prepareIncomingEditorHtml(
  html: string,
  options: { maxLength?: number; allowImages?: boolean } = {},
): string {
  let next = String(html ?? '');
  if (options.allowImages === false) {
    next = stripHtmlImages(next);
  }
  next = next.trim();
  const cap = options.maxLength;
  if (!cap) return next;
  const plain = stripHtmlText(next);
  if (plain.length <= cap) return next;
  return toTruncatedParagraph(next, cap);
}
