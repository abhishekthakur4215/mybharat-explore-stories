'use client';

import {
  forwardRef,
  useLayoutEffect,
  useRef,
  type HTMLAttributes,
  type Ref,
} from 'react';

import {
  applyMarkDataColors,
  mountTrustedSanitizedHtml,
  sanitizeAndRepairBlogHtml,
} from '@/utils/sanitizeBlogHtml';

type SanitizedHtmlProps = {
  as?: 'div' | 'span' | 'p' | 'article' | 'section';
  html: string;
  /** Apply TipTap highlight colors from `data-color` after HTML is mounted. */
  applyMarkColors?: boolean;
} & Omit<HTMLAttributes<HTMLElement>, 'children' | 'dangerouslySetInnerHTML'>;

function mergeRefs<T>(...refs: Array<Ref<T> | undefined>): (node: T | null) => void {
  return (node) => {
    for (const ref of refs) {
      if (!ref) continue;
      if (typeof ref === 'function') ref(node);
      else ref.current = node;
    }
  };
}

export const SanitizedHtml = forwardRef<HTMLElement, SanitizedHtmlProps>(
  function SanitizedHtml(
    { as = 'div', html, applyMarkColors = true, className, id, ...rest },
    forwardedRef,
  ) {
    const localRef = useRef<HTMLElement>(null);
    const Component = as;

    useLayoutEffect(() => {
      const el = localRef.current;
      if (!el) return;
      if (!html) {
        el.replaceChildren();
        return;
      }
      const safe = sanitizeAndRepairBlogHtml(html);
      mountTrustedSanitizedHtml(el, safe);
      if (applyMarkColors) {
        applyMarkDataColors(el);
      }
    }, [html, applyMarkColors]);

    if (!html) return null;

    return (
      <Component
        ref={mergeRefs(localRef, forwardedRef)}
        id={id}
        className={className}
        {...rest}
      />
    );
  },
);

export default SanitizedHtml;
