/**
 * CDN master for Create Written Story category → tags.
 * Infra hosts `written_story_categories-tags.json` on CDN.
 */
import { COMMON_CDN_BASE_URL } from '@/constants/constants';

const CDN_BASE = (COMMON_CDN_BASE_URL || 'https://cdn-beta.mybharats.in').replace(
  /\/$/,
  '',
);

/** Default CDN path — override full URL via NEXT_PUBLIC_WRITTEN_STORY_CATEGORIES_URL. */
export const WRITTEN_STORY_CATEGORIES_PATH =
  '/success-stories/config/written_story_categories-tags.json';

export const WRITTEN_STORY_CATEGORIES_URL =
  process.env.NEXT_PUBLIC_WRITTEN_STORY_CATEGORIES_URL ??
  `${CDN_BASE}${WRITTEN_STORY_CATEGORIES_PATH}`;

export const WRITTEN_STORY_CATEGORIES_REVALIDATE_SECONDS = Number(
  process.env.WRITTEN_STORY_CATEGORIES_REVALIDATE_SECONDS ?? 300,
);
