import { sanitizeInput } from '@/utils/sanitizeBlogHtml';

import { stableTagId } from './written-story-to-article';

export type TagFieldsSource = {
  tags?: string[] | null;
  tag_name?: string | null;
};

/** Comma-separated `tag_name` / `tag_id` for create/update APIs. */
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

/** Parse tags from API list fields or comma-separated `tag_name`. */
export function parseTagNamesFromApi(source: TagFieldsSource): string[] {
  if (Array.isArray(source.tags) && source.tags.length > 0) {
    return source.tags.map((tag) => String(tag).trim()).filter(Boolean);
  }

  const raw = String(source.tag_name ?? '').trim();
  if (!raw) return [];

  return raw
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean);
}
