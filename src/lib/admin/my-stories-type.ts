import { MY_STORIES_TYPE_STORAGE_KEY } from '@/constants/constants';
import { MODERATION_PATHS } from '@/lib/api/moderation';

/** Query param values for `/my-stories?type=`. */
export type MyStoriesTypeParam =
  | 'article'
  | 'written'
  | 'podcast'
  | 'reel'
  | 'media'
  | 'image-gallery'
  | 'video';

const LABEL_TO_PARAM: Record<string, MyStoriesTypeParam> = {
  Article: 'article',
  Blog: 'written',
  'Written Story': 'written',
  Podcast: 'podcast',
  Reel: 'reel',
  Media: 'media',
  'Image Gallery': 'image-gallery',
  Video: 'video',
};

const PARAM_TO_LABEL: Record<MyStoriesTypeParam, string> = {
  article: 'Article',
  written: 'Blog',
  podcast: 'Podcast',
  reel: 'Reel',
  media: 'Media',
  'image-gallery': 'Image Gallery',
  video: 'Video',
};

const DEFAULT_TYPE_PARAM: MyStoriesTypeParam = 'written';

function canUseSessionStorage(): boolean {
  return typeof window !== 'undefined' && typeof sessionStorage !== 'undefined';
}

/** Read cached Content Type tab from sessionStorage. */
export function readCachedMyStoriesTypeParam(): MyStoriesTypeParam | null {
  if (!canUseSessionStorage()) return null;
  try {
    const raw = sessionStorage.getItem(MY_STORIES_TYPE_STORAGE_KEY);
    return isMyStoriesTypeParam(raw) ? raw : null;
  } catch {
    return null;
  }
}

/** Persist Content Type tab to sessionStorage. */
export function writeCachedMyStoriesTypeParam(param: MyStoriesTypeParam): void {
  if (!canUseSessionStorage()) return;
  try {
    sessionStorage.setItem(MY_STORIES_TYPE_STORAGE_KEY, param);
  } catch {
    // Quota / private mode — ignore.
  }
}

export function isMyStoriesTypeParam(
  value: string | null | undefined,
): value is MyStoriesTypeParam {
  return (
    value === 'article' ||
    value === 'written' ||
    value === 'podcast' ||
    value === 'reel' ||
    value === 'media' ||
    value === 'image-gallery' ||
    value === 'video'
  );
}

/** Map UI Content Type label → URL `type` param. */
export function adminContentTypeToQueryParam(
  label: string,
): MyStoriesTypeParam | null {
  return LABEL_TO_PARAM[label] ?? null;
}

/** Resolve URL `type` param: URL → sessionStorage cache → default `written`. */
export function resolveMyStoriesTypeParam(
  urlParam: string | null | undefined,
): MyStoriesTypeParam {
  if (isMyStoriesTypeParam(urlParam)) return urlParam;
  const cached = readCachedMyStoriesTypeParam();
  if (cached) return cached;
  return DEFAULT_TYPE_PARAM;
}

/** Resolve URL `type` param → UI Content Type label. */
export function resolveMyStoriesContentType(
  urlParam: string | null | undefined,
): string {
  return PARAM_TO_LABEL[resolveMyStoriesTypeParam(urlParam)];
}

/** Map URL `type` param → UI Content Type label (default Blog). */
export function queryParamToAdminContentType(
  param: string | null | undefined,
): string {
  if (isMyStoriesTypeParam(param)) return PARAM_TO_LABEL[param];
  return PARAM_TO_LABEL[DEFAULT_TYPE_PARAM];
}

/** My Stories list href, optionally preserving content type. */
export function buildMyStoriesManagementHref(
  typeParam?: string | null,
): string {
  const base = MODERATION_PATHS.management;
  const resolved = isMyStoriesTypeParam(typeParam)
    ? typeParam
    : readCachedMyStoriesTypeParam();
  if (isMyStoriesTypeParam(resolved)) {
    return `${base}?type=${resolved}`;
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
