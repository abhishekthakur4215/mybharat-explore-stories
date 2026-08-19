import { MODERATION_PATHS } from '@/lib/api/moderation';

/** Query param values for `/my-stories?type=`. */
export type MyStoriesTypeParam = 'article' | 'written' | 'podcast';

const LABEL_TO_PARAM: Record<string, MyStoriesTypeParam> = {
  Article: 'article',
  Blog: 'written',
  'Written Story': 'written',
  Podcast: 'podcast',
};

const PARAM_TO_LABEL: Record<MyStoriesTypeParam, string> = {
  article: 'Article',
  written: 'Written Story',
  podcast: 'Podcast',
};

export function isMyStoriesTypeParam(
  value: string | null | undefined,
): value is MyStoriesTypeParam {
  return value === 'article' || value === 'written' || value === 'podcast';
}

/** Map UI Content Type label → URL `type` param. */
export function adminContentTypeToQueryParam(
  label: string,
): MyStoriesTypeParam | null {
  return LABEL_TO_PARAM[label] ?? null;
}

/** Map URL `type` param → UI Content Type label (default Written Story). */
export function queryParamToAdminContentType(
  param: string | null | undefined,
): string {
  if (isMyStoriesTypeParam(param)) return PARAM_TO_LABEL[param];
  return 'Written Story';
}

/** My Stories list href, optionally preserving content type. */
export function buildMyStoriesManagementHref(
  typeParam?: string | null,
): string {
  const base = MODERATION_PATHS.management;
  if (isMyStoriesTypeParam(typeParam)) {
    return `${base}?type=${typeParam}`;
  }
  return base;
}

/** Append a query param to an in-app href (`?` vs `&` handled). */
export function appendQueryParam(
  href: string,
  key: string,
  value: string,
): string {
  const separator = href.includes('?') ? '&' : '?';
  return `${href}${separator}${encodeURIComponent(key)}=${encodeURIComponent(value)}`;
}

/** Preserve My Stories content-type filter on edit/create return links. */
export function appendMyStoriesTypeToHref(
  href: string,
  typeParam: MyStoriesTypeParam,
): string {
  return appendQueryParam(href, 'type', typeParam);
}

/** Map admin Content Type label → filtered My Stories href. */
export function myStoriesHrefForContentTypeLabel(label: string): string {
  return buildMyStoriesManagementHref(adminContentTypeToQueryParam(label));
}

/** Resolve My Stories back-link for the written-story create/edit form. */
export function resolveMyStoriesHrefForWrittenForm(options: {
  typeFromUrl?: string | null;
  editTargetKind?: 'blog' | 'article' | null;
  storyTypeLabel?: string;
}): string {
  if (isMyStoriesTypeParam(options.typeFromUrl)) {
    return buildMyStoriesManagementHref(options.typeFromUrl);
  }
  if (options.editTargetKind === 'blog') {
    return buildMyStoriesManagementHref('written');
  }
  if (options.editTargetKind === 'article') {
    return buildMyStoriesManagementHref('article');
  }
  const fromLabel = adminContentTypeToQueryParam(options.storyTypeLabel ?? '');
  return buildMyStoriesManagementHref(fromLabel);
}
