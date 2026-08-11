import { MODERATION_PATHS } from '@/lib/api/moderation-config';

/** Query param values for `/my-stories?type=`. */
export type MyStoriesTypeParam = 'article' | 'written' | 'podcast';

const LABEL_TO_PARAM: Record<string, MyStoriesTypeParam> = {
  Article: 'article',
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
