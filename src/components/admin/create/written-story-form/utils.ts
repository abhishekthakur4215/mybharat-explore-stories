import type { WrittenStoryField } from '@/lib/validation/written-story';

import type { WrittenStoryFormIds, WrittenStoryStep } from './types';

export function todayIsoDate(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const ARTICLE_STEP1_FIELDS: WrittenStoryField[] = [
  'storyType',
  'title',
  'shortDescription',
  'category',
  'tags',
  'cover',
];

const BLOG_STEP1_FIELDS: WrittenStoryField[] = [
  'storyType',
  'title',
  'category',
  'cover',
  'authorBio',
];

const ARTICLE_STEP3_FIELDS: WrittenStoryField[] = [
  'authorName',
  'authorType',
  'state',
  'district',
  'publishDate',
];

const BLOG_STEP3_FIELDS: WrittenStoryField[] = [
  'authorName',
  'state',
  'district',
  'publishDate',
];

export function step1Fields(storyType: string): WrittenStoryField[] {
  return storyType === 'Blog' ? BLOG_STEP1_FIELDS : ARTICLE_STEP1_FIELDS;
}

export function step3Fields(storyType: string): WrittenStoryField[] {
  return storyType === 'Blog' ? BLOG_STEP3_FIELDS : ARTICLE_STEP3_FIELDS;
}

export function allFieldOrder(storyType: string): WrittenStoryField[] {
  return [...step1Fields(storyType), 'body', ...step3Fields(storyType)];
}

export function stepForField(
  storyType: string,
  field: WrittenStoryField,
): WrittenStoryStep {
  if (step1Fields(storyType).includes(field)) return 1;
  if (field === 'body') return 2;
  return 3;
}

export function buildWrittenStoryFormIds(formId: string): WrittenStoryFormIds {
  return {
    title: `${formId}-title`,
    shortDesc: `${formId}-short-desc`,
    cover: `${formId}-cover`,
    authorBio: `${formId}-author-bio`,
    authorBioError: `${formId}-author-bio-error`,
    body: `${formId}-body`,
    bodyError: `${formId}-body-error`,
    author: `${formId}-author`,
    authorType: `${formId}-author-type`,
    state: `${formId}-state`,
    district: `${formId}-district`,
    publishDate: `${formId}-publish-date`,
    tags: `${formId}-tags`,
    tagsMenu: `${formId}-tags-menu`,
    category: `${formId}-category`,
  };
}

export function focusWrittenStoryField(
  ids: WrittenStoryFormIds,
  field: WrittenStoryField,
): void {
  const map: Partial<Record<WrittenStoryField, string>> = {
    title: ids.title,
    shortDescription: ids.shortDesc,
    category: ids.category,
    tags: ids.tags,
    cover: ids.cover,
    authorBio: ids.authorBio,
    body: ids.body,
    authorName: ids.author,
    authorType: ids.authorType,
    state: ids.state,
    district: ids.district,
    publishDate: ids.publishDate,
  };

  const elementId = map[field];
  const el = elementId ? document.getElementById(elementId) : null;
  if (el instanceof HTMLElement) {
    el.focus();
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}
