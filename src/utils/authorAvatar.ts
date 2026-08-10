import {
  DEFAULT_AUTHOR_AVATAR_FEMALE_PATH,
  DEFAULT_AUTHOR_AVATAR_MALE_PATH,
} from '@/constants/constants';

/** API values are `"Male"` or `"Female"` only (case-insensitive). Anything else uses the female asset. */
export function isMaleGender(g: unknown): boolean {
  const s = String(g ?? '').trim().toLowerCase();
  return s === 'male' || s === 'm' || s === '1';
}

/** CDN path only (for API payloads), e.g. `/mybharat/assets/img/.../img_default_female.svg`. */
export function defaultAuthorAvatarPath(gender: unknown): string {
  return isMaleGender(gender)
    ? DEFAULT_AUTHOR_AVATAR_MALE_PATH
    : DEFAULT_AUTHOR_AVATAR_FEMALE_PATH;
}
