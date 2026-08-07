/**
 * CDN master for Create Written Story category → tags.
 * Live (beta): `{CDN}/mybharat/assets/MYBharat_json/written_story_categories-tags.json`
 */
import { COMMON_CDN_BASE_URL } from '@/constants/constants';

const CDN_BASE = (COMMON_CDN_BASE_URL || 'https://cdn-beta.mybharats.in').replace(
  /\/$/,
  '',
);

/**
 * Default CDN path under `NEXT_PUBLIC_CDN_BASE_URL`.
 * Override full URL via `NEXT_PUBLIC_WRITTEN_STORY_CATEGORIES_URL` if needed.
 */
export const WRITTEN_STORY_CATEGORIES_PATH =
  '/mybharat/assets/MYBharat_json/written_story_categories-tags.json';

export const WRITTEN_STORY_CATEGORIES_URL =
  process.env.NEXT_PUBLIC_WRITTEN_STORY_CATEGORIES_URL ??
  `${CDN_BASE}${WRITTEN_STORY_CATEGORIES_PATH}`;

export const WRITTEN_STORY_CATEGORIES_REVALIDATE_SECONDS = Number(
  process.env.WRITTEN_STORY_CATEGORIES_REVALIDATE_SECONDS ?? 300,
);
