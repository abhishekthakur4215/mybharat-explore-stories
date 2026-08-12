import { sanitizeInput } from '@/utils/sanitizeBlogHtml';

import { stableTagId } from './written-story-to-article';

export type ArticleTag = {
  id: number;
  name: string;
};

export type TagFieldsSource = {
  tags?: Array<string | ArticleTag> | null;
  tag_name?: string | null;
};

/** Comma-separated `tag_name` / `tag_id` for blog create/update APIs. */
export function formatTagFieldsForApi(tags: string[]): {
  tag_name: string;
  tag_id: string;
} {
  const names = tags
    .map((tag) => sanitizeInput(tag).trim())
    .filter(Boolean);

  if (names.length === 0) {
    return { tag_name: '', tag_id: '' };
  }

  return {
    tag_name: names.join(','),
    tag_id: names.map(stableTagId).join(','),
  };
}

/**
 * Article create/update: persist `tags` JSON and mirror legacy `tag_id` / `tag_name`.
 */
export function formatArticleTagFieldsForApi(tags: string[]): {
  tag_name: string;
  tag_id: number;
  tags: ArticleTag[];
} {
  const names = tags
    .map((tag) => sanitizeInput(tag).trim())
    .filter(Boolean);

  if (names.length === 0) {
    return { tag_name: '', tag_id: 0, tags: [] };
  }

  const articleTags = names.map((name) => ({
    id: stableTagId(name),
    name,
  }));

  return {
    tag_name: names.join(', '),
    tag_id: articleTags[0].id,
    tags: articleTags,
  };
}

/** Parse tag names from API `tags` JSON, legacy string array, or `tag_name`. */
export function parseTagNamesFromApi(source: TagFieldsSource): string[] {
  if (Array.isArray(source.tags) && source.tags.length > 0) {
    return source.tags
      .map((tag) => {
        if (typeof tag === 'string') return tag.trim();
        if (tag && typeof tag === 'object' && 'name' in tag) {
          return String(tag.name).trim();
        }
        return '';
      })
      .filter(Boolean);
  }

  const raw = String(source.tag_name ?? '').trim();
  if (!raw) return [];

  return raw
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean);
}
