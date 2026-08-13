'use client';

import { sanitizeBlogHtml } from '@/utils/sanitizeBlogHtml';

type SanitizedHtmlProps = {
  as?: 'div' | 'span' | 'p' | 'article' | 'section';
  html: string;
  className?: string;
  id?: string;
};

export function SanitizedHtml({
  as: Component = 'div',
  html,
  className,
  id,
}: SanitizedHtmlProps) {
  if (!html) return null;
  const sanitized = sanitizeBlogHtml(html);

  return (
    <Component
      id={id}
      className={className}
      dangerouslySetInnerHTML={{ __html: sanitized }}
    />
  );
}

export default SanitizedHtml;
