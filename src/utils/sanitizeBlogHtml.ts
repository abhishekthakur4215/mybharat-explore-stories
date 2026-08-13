// Shared DOMPurify rules for editor HTML; aligned with blog frontend sanitizer.
import DOMPurify, { type Config as DomPurifyConfig } from 'dompurify';

const RICH_EDITOR_ALLOWED_TAGS = [
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'strike',
  'a',
  'span',
  'mark',
  'img',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'ul',
  'ol',
  'li',
  'blockquote',
  'pre',
  'code',
  'hr',
] as const;

/**
 * https/mailto, or same-origin CDN-relative paths (`/articles/...`).
 * No `data:` / `blob:` / `javascript:` (blocks base64 img DoS / filter bypass).
 */
const BLOG_HTML_ALLOWED_URI_REGEXP = /^(?:(?:https?|mailto):|\/(?!\/))/i;

const BLOCKED_HTML_PATTERNS: readonly RegExp[] = [
  /<\s*script\b/i,
  /<\s*iframe\b/i,
  /<\s*object\b/i,
  /<\s*embed\b/i,
  /<\s*link\b/i,
  /<\s*meta\b/i,
  /<\s*base\b/i,
  /<\s*svg\b[^>]*\bon\w+/i,
  /javascript\s*:/i,
  /vbscript\s*:/i,
  /\bon\w+\s*=/i,
  /data\s*:\s*text\/html/i,
];

export const BLOCKED_CONTENT_MSG =
  'Scripts and unsafe HTML are not allowed.';

export const MARKUP_NOT_ALLOWED_MSG =
  'HTML, code, and markup are not allowed in this field.';

/** Decode entity-encoded markup so `&lt;script&gt;` is caught by blocked-content checks. */
export function decodeHtmlEntitiesForSanitize(raw: string): string {
  const input = String(raw ?? '');
  if (!input.trim()) return '';

  if (
    typeof document !== 'undefined' &&
    /&(?:lt|gt|#0*60|#0*62|#x0*3c|#x0*3e|amp);/i.test(input)
  ) {
    const textarea = document.createElement('textarea');
    textarea.innerHTML = input;
    return textarea.value;
  }

  return input
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&')
    .replace(/&#0*60;?/gi, '<')
    .replace(/&#0*62;?/gi, '>')
    .replace(/&#x0*3c;?/gi, '<')
    .replace(/&#x0*3e;?/gi, '>');
}

/** Detect JSX/HTML/code pasted into plain-text fields (after or without angle brackets). */
const MARKUP_OR_CODE_PATTERNS: readonly RegExp[] = [
  /<\s*\/?[a-zA-Z][^>]*>/,
  /\bclassName\s*=/,
  /\bclass\s*=\s*["']/i,
  /\baria-[a-z-]+\s*=/i,
  /\bux4g-[a-z0-9-]+/i,
  /\bimport\s+[\w*{]/,
  /\bexport\s+(default\s+)?[\w(]/,
  /\bconst\s+\w+\s*=/,
  /\(\s*\)\s*=>/,
  /\{\/\*/,
  /\*\/\s*\}/,
  /\b(?:div|span|button|section|h[1-6]|p|a)\s+className\s*=/i,
  /\b(?:div|span|button|section|h[1-6]|p|a)\s+class\s*=/i,
  /\/(?:div|span|button|section|h[1-6]|p|a)\b/i,
  /\btype\s*=\s*["']button["']/i,
  /\bux4g-(?:target|toggle|parent)\s*=/i,
  /\bid\s*=\s*["'][^"']+["']/i,
];

export function containsMarkupOrCodeContent(raw: string): boolean {
  const decoded = decodeHtmlEntitiesForSanitize(raw);
  if (/[<>]/.test(decoded)) return true;
  const sample = decoded.trim();
  if (!sample) return false;
  return MARKUP_OR_CODE_PATTERNS.some((pattern) => pattern.test(sample));
}

/** True when decoded HTML/plain text still contains script or event-handler payloads. */
export function containsBlockedHtmlPayload(raw: string): boolean {
  const decoded = decodeHtmlEntitiesForSanitize(raw);
  return BLOCKED_HTML_PATTERNS.some((pattern) => pattern.test(decoded));
}

/** Plain-text fields (title, description): block markup remnants and script-like copy. */
export function containsBlockedPlainText(raw: string): boolean {
  if (containsBlockedHtmlPayload(raw)) return true;
  if (containsMarkupOrCodeContent(raw)) return true;
  const cleaned = String(raw ?? '')
    .replace(/</g, '')
    .replace(/>/g, '');
  return (
    /\/script\b/i.test(cleaned) ||
    (/\balert\s*\(/i.test(cleaned) && /\bscript\b/i.test(cleaned)) ||
    (/\balert\s*\(/i.test(cleaned) && /script/i.test(cleaned))
  );
}

/** Remove `src`/`href` values outside the allowlist; drop `<img>` with no safe `src`. */
function stripDisallowedUriAttrs(html: string): string {
  if (typeof document === 'undefined' || !String(html ?? '').trim()) {
    return html;
  }

  const tpl = document.createElement('template');
  tpl.innerHTML = html;

  tpl.content.querySelectorAll('[src], [href]').forEach((node) => {
    const el = node as Element;
    for (const attr of ['src', 'href'] as const) {
      const value = el.getAttribute(attr);
      if (value && !BLOG_HTML_ALLOWED_URI_REGEXP.test(value.trim())) {
        el.removeAttribute(attr);
      }
    }
    if (el.tagName === 'IMG' && !el.getAttribute('src')) {
      el.remove();
    }
  });

  return tpl.innerHTML;
}

export const BLOG_HTML_PURIFY_CONFIG: DomPurifyConfig = {
  ALLOWED_TAGS: [...RICH_EDITOR_ALLOWED_TAGS],
  ALLOWED_ATTR: [
    'href',
    'target',
    'rel',
    'class',
    'src',
    'alt',
    'title',
    'data-color',
    'data-text-color',
  ],
  ALLOWED_URI_REGEXP: BLOG_HTML_ALLOWED_URI_REGEXP,
};

/**
 * Browser uses DOMPurify; non-browser strips tags only (no full parity).
 * Prefer calling from client for API-bound HTML.
 */
export function sanitizeBlogHtml(html: string): string {
  const decoded = decodeHtmlEntitiesForSanitize(html);
  if (typeof window === 'undefined') {
    return decoded.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  }
  return stripDisallowedUriAttrs(
    DOMPurify.sanitize(decoded, BLOG_HTML_PURIFY_CONFIG),
  );
}

/** Plain-text / textarea inputs: strip markup and common XSS vectors before state/API. */
export function sanitizeInput(raw: string): string {
  let s = String(raw ?? '').replace(/\0/g, '');

  // Decode entity-encoded brackets so `&lt;script&gt;` cannot bypass `<>` stripping.
  s = s
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#0*60;?/gi, '<')
    .replace(/&#0*62;?/gi, '>')
    .replace(/&#x0*3c;?/gi, '<')
    .replace(/&#x0*3e;?/gi, '>');

  s = s.replace(/</g, '').replace(/>/g, '');

  return s
    .replace(/javascript\s*:/gi, '')
    .replace(/vbscript\s*:/gi, '')
    .replace(/data\s*:/gi, '');
}

export function isAllowedLinkHref(href: string): boolean {
  if (!href) return false;
  const trimmed = href.trim();
  return /^(?:https?:\/\/|mailto:|\/)/i.test(trimmed);
}

export function normalizeRichEditorHtmlWithDomPurify(
  rawHtml: string,
  purify: typeof import('dompurify').default,
): string {
  if (!rawHtml || !rawHtml.trim()) return '';
  return purify.sanitize(rawHtml, BLOG_HTML_PURIFY_CONFIG);
}
