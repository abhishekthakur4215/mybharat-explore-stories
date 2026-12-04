import { ADMIN_CREATE_ROUTES } from '@/data/admin-create';
import {
  encodeArticleIdParam,
  encodeBlogIdParam,
  resolveArticleIdParam,
} from '@/lib/id-crypto';
import { isMyStoriesTypeParam } from '@/lib/admin/my-stories-type';

function appendMyStoriesTypeQuery(
  href: string,
  typeParam?: string | null,
): string {
  if (!isMyStoriesTypeParam(typeParam)) return href;
  const separator = href.includes('?') ? '&' : '?';
  return `${href}${separator}type=${typeParam}`;
}

/** Admin create URL for a new written story (no edit id). */
export function buildWrittenStoryCreateHref(typeParam?: string | null): string {
  return appendMyStoriesTypeQuery(ADMIN_CREATE_ROUTES.written, typeParam);
}

/** Admin edit URL for a WP written story (blog kind token). */
export function buildWrittenStoryEditHref(
  blogId: number | string,
  typeParam?: string | null,
): string {
  const numeric = Number(blogId);
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return buildWrittenStoryCreateHref(typeParam ?? 'written');
  }
  const base = `${ADMIN_CREATE_ROUTES.written}?id=${encodeBlogIdParam(numeric)}`;
  return appendMyStoriesTypeQuery(base, typeParam ?? 'written');
}

/** Admin edit URL for an article (article kind token). */
export function buildArticleEditHref(
  articleId: number | string,
  typeParam?: string | null,
): string {
  const raw = String(articleId).trim();
  if (!raw || raw === 'undefined' || raw === 'null') {
    return buildWrittenStoryCreateHref(typeParam ?? 'article');
  }

  const numericId = resolveArticleIdParam(raw);
  if (numericId > 0) {
    const base = `${ADMIN_CREATE_ROUTES.written}?id=${encodeArticleIdParam(numericId)}`;
    return appendMyStoriesTypeQuery(base, typeParam ?? 'article');
  }

  return buildWrittenStoryCreateHref(typeParam ?? 'article');
}

/** Resolve admin row id to numeric blog id (strips `written-` prefix). */
export function resolveAdminWrittenStoryBlogId(rowId: string): number {
  const raw = rowId.trim();
  const blogId = raw.startsWith('written-') ? raw.slice('written-'.length) : raw;
  const numeric = Number(blogId);
  return Number.isFinite(numeric) && numeric > 0 ? Math.trunc(numeric) : 0;
}

/** Upload podcast route with optional My Stories return type. */
export function buildPodcastUploadHref(typeParam?: string | null): string {
  return appendMyStoriesTypeQuery(ADMIN_CREATE_ROUTES.podcast, typeParam ?? 'podcast');
}

/** Admin edit URL for a podcast (same form + `?id=`). */
export function buildPodcastEditHref(
  podcastId: string,
  typeParam?: string | null,
): string {
  const id = podcastId.trim();
  if (!id) return buildPodcastUploadHref(typeParam ?? 'podcast');
  const base = `${ADMIN_CREATE_ROUTES.podcast}?id=${encodeURIComponent(id)}`;
  return appendMyStoriesTypeQuery(base, typeParam ?? 'podcast');
}

/** Upload reel route with optional My Stories return type. */
export function buildReelUploadHref(typeParam?: string | null): string {
  return appendMyStoriesTypeQuery(ADMIN_CREATE_ROUTES.reel, typeParam ?? 'reel');
}

/** Upload media route with optional My Stories return type. */
export function buildMediaUploadHref(typeParam?: string | null): string {
  return appendMyStoriesTypeQuery(ADMIN_CREATE_ROUTES.media, typeParam ?? 'media');
}

/** Admin edit URL for a media item (same form + `?id=`). */
export function buildMediaEditHref(
  mediaId: string,
  typeParam?: string | null,
): string {
  const id = mediaId.trim();
  if (!id) return buildMediaUploadHref(typeParam ?? 'media');
  const base = `${ADMIN_CREATE_ROUTES.media}?id=${encodeURIComponent(id)}`;
  return appendMyStoriesTypeQuery(base, typeParam ?? 'media');
}

/** Admin edit URL for a reel (same form + `?id=`). */
export function buildReelEditHref(
  reelId: string,
  typeParam?: string | null,
): string {
  const id = reelId.trim();
  if (!id) return buildReelUploadHref(typeParam ?? 'reel');
  const base = `${ADMIN_CREATE_ROUTES.reel}?id=${encodeURIComponent(id)}`;
  return appendMyStoriesTypeQuery(base, typeParam ?? 'reel');
}
