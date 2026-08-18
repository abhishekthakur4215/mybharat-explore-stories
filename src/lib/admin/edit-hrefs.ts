import { ADMIN_CREATE_ROUTES } from '@/data/admin-create';
import {
  encodeArticleIdParam,
  encodeBlogIdParam,
  resolveArticleIdParam,
} from '@/lib/id-crypto';

/** Admin create URL for a new written story (no edit id). */
export function buildWrittenStoryCreateHref(): string {
  return ADMIN_CREATE_ROUTES.written;
}

/** Admin edit URL for a WP written story (blog kind token). */
export function buildWrittenStoryEditHref(blogId: number | string): string {
  const numeric = Number(blogId);
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return ADMIN_CREATE_ROUTES.written;
  }
  return `${ADMIN_CREATE_ROUTES.written}?id=${encodeBlogIdParam(numeric)}`;
}

/** Admin edit URL for an article (article kind token). */
export function buildArticleEditHref(articleId: number | string): string {
  const raw = String(articleId).trim();
  if (!raw || raw === 'undefined' || raw === 'null') {
    return ADMIN_CREATE_ROUTES.written;
  }

  const numericId = resolveArticleIdParam(raw);
  if (numericId > 0) {
    return `${ADMIN_CREATE_ROUTES.written}?id=${encodeArticleIdParam(numericId)}`;
  }

  return ADMIN_CREATE_ROUTES.written;
}

/** Resolve admin row id to numeric blog id (strips `written-` prefix). */
export function resolveAdminWrittenStoryBlogId(rowId: string): number {
  const raw = rowId.trim();
  const blogId = raw.startsWith('written-') ? raw.slice('written-'.length) : raw;
  const numeric = Number(blogId);
  return Number.isFinite(numeric) && numeric > 0 ? Math.trunc(numeric) : 0;
}
