import {
  WRITTEN_AUTHOR_TYPES,
  WRITTEN_STORY_CATEGORIES,
} from '@/data/written-story-form';
import type { MediaUploadFile } from '@/data/reel-media-form';
import { BLOG_FALLBACK_IMAGE, buildCdnUrl } from '@/lib/api/blog-config';
import { WRITTEN_AUTHOR_TYPE_API, WRITTEN_CATEGORY_IDS, stableTagId } from '@/lib/mappers/written-story-to-article';
import type { ArticleApiItem, CreateArticlePayload } from '@/types/articles';

export type ArticleFormPrefill = {
  title: string;
  shortDescription: string;
  bodyHtml: string;
  category: string;
  tags: string[];
  publishDate: string;
  authorName: string;
  authorType: string;
  authorStateId: number;
  authorDistrictId: number;
  articleUploadPath: string;
};

function firstNonEmpty(...values: Array<string | null | undefined>): string {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}

function toPostedDate(raw?: string | null): string {
  if (!raw?.trim()) return '';
  const value = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10);
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Local calendar date as YYYY-MM-DD (for duplicate draft posted_date). */
export function todayIsoDate(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function resolveCategoryName(item: ArticleApiItem): string {
  const raw = firstNonEmpty(item.category_name, item.category);
  if (
    WRITTEN_STORY_CATEGORIES.includes(
      raw as (typeof WRITTEN_STORY_CATEGORIES)[number],
    )
  ) {
    return raw;
  }
  return raw;
}

function resolveAuthorTypeLabel(apiType?: string): string {
  const normalized = (apiType ?? '').trim().toLowerCase();
  if (!normalized) return 'MY Bharat Volunteer';
  const match = (
    Object.entries(WRITTEN_AUTHOR_TYPE_API) as Array<
      [(typeof WRITTEN_AUTHOR_TYPES)[number], string]
    >
  ).find(([, value]) => value === normalized);
  if (match) return match[0];
  if (normalized === 'youth') return 'MY Bharat Volunteer';
  return 'MY Bharat Volunteer';
}

function resolveTags(item: ArticleApiItem): string[] {
  if (Array.isArray(item.tags) && item.tags.length > 0) {
    return item.tags.map((tag) => String(tag).trim()).filter(Boolean);
  }
  const single = firstNonEmpty(item.tag_name);
  return single ? [single] : [];
}

function resolveCategoryId(item: ArticleApiItem, categoryName: string): number {
  if (typeof item.category_id === 'number' && Number.isFinite(item.category_id)) {
    return Math.trunc(item.category_id);
  }
  return (
    WRITTEN_CATEGORY_IDS[
      categoryName as (typeof WRITTEN_STORY_CATEGORIES)[number]
    ] ?? 0
  );
}

/**
 * Map GET /articles/:id item → create/update payload.
 * Pass `articleStatus` to override (e.g. `4` for duplicate-as-draft).
 * Pass `useTodayPostedDate` so duplicate drafts get today's posted_date.
 */
export function mapArticleApiToCreatePayload(
  item: ArticleApiItem,
  options?: { articleStatus?: number; useTodayPostedDate?: boolean },
): CreateArticlePayload {
  const categoryName = resolveCategoryName(item);
  const tags = resolveTags(item);
  const firstTag = tags[0] ?? '';
  const title = firstNonEmpty(item.article_title, item.title) || 'Untitled';
  const summary = firstNonEmpty(item.article_summary, item.summary);
  const description = firstNonEmpty(
    item.article_description,
    item.content,
  );
  const postedDate = options?.useTodayPostedDate
    ? todayIsoDate()
    : toPostedDate(item.posted_date || item.publishedAt || item.createdAt);
  const authorType = firstNonEmpty(item.author_type) || 'youth';
  const tagId =
    typeof item.tag_id === 'number' && Number.isFinite(item.tag_id)
      ? Math.trunc(item.tag_id)
      : stableTagId(firstTag);

  const statusFromItem =
    typeof item.article_status === 'number'
      ? item.article_status
      : typeof item.status === 'number'
        ? item.status
        : 4;

  return {
    article_title: title,
    category_id: resolveCategoryId(item, categoryName),
    category_name: categoryName,
    tag_id: tagId,
    tag_name: firstTag || firstNonEmpty(item.tag_name),
    article_upload_path: firstNonEmpty(item.article_upload_path),
    article_description: description,
    article_summary: summary,
    posted_date: postedDate,
    author_user_id:
      typeof item.author_user_id === 'number'
        ? Math.trunc(item.author_user_id)
        : Number(item.authorId) || 0,
    author_name: firstNonEmpty(item.author_name, item.authorName),
    author_img: firstNonEmpty(item.author_img),
    author_bio: firstNonEmpty(item.author_bio),
    author_type: authorType,
    author_state_id:
      typeof item.author_state_id === 'number'
        ? Math.trunc(item.author_state_id)
        : 0,
    author_state: firstNonEmpty(item.author_state, item.state_name),
    author_district_id:
      typeof item.author_district_id === 'number'
        ? Math.trunc(item.author_district_id)
        : 0,
    author_district: firstNonEmpty(item.author_district, item.district_name),
    article_status:
      options?.articleStatus !== undefined
        ? options.articleStatus
        : statusFromItem,
  };
}

/** Map GET /articles/:id item → create-form field defaults for edit prefill. */
export function mapArticleApiToFormPrefill(
  item: ArticleApiItem,
): ArticleFormPrefill {
  const category = resolveCategoryName(item);
  return {
    title: firstNonEmpty(item.article_title, item.title),
    shortDescription: firstNonEmpty(item.article_summary, item.summary),
    bodyHtml: firstNonEmpty(item.article_description, item.content),
    category,
    tags: resolveTags(item),
    publishDate: toPostedDate(
      item.posted_date || item.publishedAt || item.createdAt,
    ),
    authorName: firstNonEmpty(item.author_name, item.authorName),
    authorType: resolveAuthorTypeLabel(item.author_type),
    authorStateId:
      typeof item.author_state_id === 'number'
        ? Math.trunc(item.author_state_id)
        : 0,
    authorDistrictId:
      typeof item.author_district_id === 'number'
        ? Math.trunc(item.author_district_id)
        : 0,
    articleUploadPath: firstNonEmpty(item.article_upload_path),
  };
}

/**
 * Build a cover chip with thumbnail for the edit form when the article
 * already has a cover image on CDN.
 */
export function existingCoverFileFromArticle(
  item: ArticleApiItem,
): MediaUploadFile | null {
  const rawPath = firstNonEmpty(item.article_upload_path);
  if (!rawPath) return null;

  const previewUrl = buildCdnUrl(rawPath, BLOG_FALLBACK_IMAGE);
  if (!previewUrl || previewUrl === BLOG_FALLBACK_IMAGE) return null;

  const fileName =
    rawPath.split('/').pop()?.split('?')[0]?.trim() || 'cover.jpg';

  return {
    id: `existing-cover-${fileName}`,
    name: fileName,
    sizeLabel: 'Uploaded',
    previewUrl,
  };
}
