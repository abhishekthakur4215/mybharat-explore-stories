/**
 * Plain-text / textarea inputs: strip markup and common XSS vectors before state/API.
 * Ported from blog frontend for Footer feedback modal (no DOMPurify dependency).
 */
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
