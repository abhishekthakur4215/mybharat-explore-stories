import {
  WRITTEN_AUTHOR_TYPE_OPTIONS,
  WRITTEN_STORY_CATEGORIES,
  resolveWrittenAuthorTypeValue,
  type WrittenAuthorTypeValue,
} from '@/data/written-story-form';
import {
  formatArticleTagFieldsForApi,
} from '@/lib/mappers/tag-fields';
import {
  sanitizeBlogHtml,
  sanitizeInput,
} from '@/utils/sanitizeBlogHtml';
import { authorImageDisplaySrc } from '@/utils/authorImage';
import type { CreateArticlePayload } from '@/types/articles';
import type { User } from '@/types/ui/user';

/** Stable category ids for current UI option lists (until master API exists). */
export const WRITTEN_CATEGORY_IDS: Record<
  (typeof WRITTEN_STORY_CATEGORIES)[number],
  number
> = {
  Volunteering: 1,
  'Experiential Learning': 2,
  'Skill Development': 3,
  'Youth Leadership': 4,
  'Innovation & Entrepreneurship': 5,
  'Community Development': 6,
  'Environment & Sustainability': 7,
  'Health & Wellness': 8,
  'Sports & Fitness': 9,
  'Arts, Culture & Heritage': 10,
  'Government Campaigns': 11,
  'Success & Achievements': 12,
};

/**
 * Form slug → API `author_type` code.
 * UI/form use `youth|nodal|partner`; API samples use the same string codes
 * (master ids 6/18/51 are only for resolving profile `user_type`).
 */
export const WRITTEN_AUTHOR_TYPE_API: Record<WrittenAuthorTypeValue, string> =
  Object.fromEntries(
    WRITTEN_AUTHOR_TYPE_OPTIONS.map((item) => [item.value, item.value]),
  ) as Record<WrittenAuthorTypeValue, string>;

/** Deterministic positive tag id from a tag name (stable across sessions). */
export function stableTagId(tagName: string): number {
  const normalized = tagName.trim().toLowerCase();
  if (!normalized) return 0;
  let hash = 0;
  for (let i = 0; i < normalized.length; i += 1) {
    hash = (hash * 31 + normalized.charCodeAt(i)) >>> 0;
  }
  return (hash % 900_000) + 1;
}

function todayIsoDate(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function resolveAuthorImg(user: User | null): string {
  const profilePic = (user?.profile_pic || user?.logoImage || '').trim();
  if (!profilePic) return '';
  if (/^https?:\/\//i.test(profilePic)) return profilePic;
  return authorImageDisplaySrc(profilePic);
}

function normalizeArticleUploadPath(path: string): string {
  const trimmed = path.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

export type WrittenStoryArticleInput = {
  title: string;
  shortDescription: string;
  bodyHtml: string;
  category: string;
  tags: string[];
  /** Ignored on create — posted_date is always today. Kept for call-site compatibility. */
  publishDate?: string;
  authorName: string;
  authorType: string;
  authorStateId: number;
  authorState: string;
  authorDistrictId: number;
  authorDistrict: string;
  /** Cover upload path — empty until an upload API exists. */
  articleUploadPath?: string;
  /** 4 = draft, 3 = pending (publish for review). */
  articleStatus: 3 | 4;
  user: User | null;
  /** Optional clock for tests; defaults to now. */
  now?: Date;
};

export function mapWrittenStoryToCreateArticle(
  input: WrittenStoryArticleInput,
): CreateArticlePayload {
  const categoryName = input.category.trim();
  const categoryId =
    WRITTEN_CATEGORY_IDS[
      categoryName as (typeof WRITTEN_STORY_CATEGORIES)[number]
    ] ?? 0;

  const tagFields = formatArticleTagFieldsForApi(input.tags);
  const authorTypeKey = resolveWrittenAuthorTypeValue(input.authorType);
  const authorType = WRITTEN_AUTHOR_TYPE_API[authorTypeKey];

  const authorUserId = Number(input.user?.userId) || 0;
  const articleSummary = sanitizeInput(input.shortDescription).trim();

  return {
    article_title: sanitizeInput(input.title).trim(),
    category_id: categoryId,
    category_name: categoryName,
    tags: tagFields.tags,
    tag_id: tagFields.tag_id,
    tag_name: tagFields.tag_name,
    article_upload_path: normalizeArticleUploadPath(
      input.articleUploadPath ?? '',
    ),
    article_description: sanitizeBlogHtml(input.bodyHtml),
    article_summary: articleSummary,
    posted_date: todayIsoDate(input.now),
    author_user_id: authorUserId,
    author_name:
      sanitizeInput(input.authorName).trim() ||
      sanitizeInput(input.user?.name ?? '').trim(),
    author_img: resolveAuthorImg(input.user),
    author_bio: articleSummary,
    author_type: authorType,
    author_state_id: input.authorStateId,
    author_state: input.authorState.trim(),
    author_district_id: input.authorDistrictId,
    author_district: input.authorDistrict.trim(),
    article_status: input.articleStatus,
  };
}
