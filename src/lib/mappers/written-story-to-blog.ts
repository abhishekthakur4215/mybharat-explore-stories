import { WRITTEN_CATEGORY_IDS } from '@/lib/mappers/written-story-to-article';
import { formatTagFieldsForApi } from '@/lib/mappers/tag-fields';
import { BLOG_MODERATION_STATUS } from '@/lib/api/blog-moderation';
import { normalizePlainTextField } from '@/lib/form/sanitizedTextHandlers';
import { toPlainAuthorBio } from '@/lib/validation/written-story';

import { sanitizeBlogHtml, sanitizeInput } from '@/utils/sanitizeBlogHtml';

import type { CreateBlogPayload, UpdateBlogContentPayload } from '@/types/blog';

import type { User } from '@/types/ui/user';

import { defaultAuthorAvatarPath } from '@/utils/authorAvatar';

import { extractUsersPathForApi } from '@/utils/authorImage';



function asText(value: unknown, fallback = ''): string {

  if (value == null) return fallback;

  const text = String(value).trim();

  return text || fallback;

}

/** Same reduce logic as mybharat_blog_frontend PostBlog. */

function buildAuthorAddress(user: User | null): string {

  return [user?.address, user?.address2, user?.city, user?.state].reduce<

    string

  >((acc, value) => {

    const trimmed = asText(value);

    if (trimmed && acc) return `${acc}, ${trimmed}`;

    return acc || trimmed;

  }, '');

}



function resolveAuthorImg(user: User | null): string {

  if (!user) return defaultAuthorAvatarPath(undefined);

  const profilePic = asText(user.profile_pic);

  if (profilePic) return extractUsersPathForApi(profilePic);

  return defaultAuthorAvatarPath(user.gender);

}



export type WrittenStoryBlogInput = {

  title: string;

  bodyHtml: string;

  category: string;

  /** Selected tags — sent as comma-separated `tag_name` / `tag_id`. */
  tags?: string[];

  authorBioHtml: string;

  /** Cover path after Yuva upload — `/blogs/blog_images/...`. */

  blogCoverImage: string;

  /** 4 = draft, 3 = pending (publish for review). */

  blogStatus:
    | typeof BLOG_MODERATION_STATUS.pending
    | typeof BLOG_MODERATION_STATUS.draft
    | typeof BLOG_MODERATION_STATUS.unpublished;

  /** Step-3 form values — unused for blog payload (profile fields match blogs frontend). */

  authorName?: string;

  authorStateId?: number;

  authorState?: string;

  authorCityId?: number;

  authorCity?: string;

  user: User | null;

};



export function mapWrittenStoryToCreateBlog(

  input: WrittenStoryBlogInput,

): CreateBlogPayload {

  const categoryName = input.category.trim();

  const categoryId =

    WRITTEN_CATEGORY_IDS[

      categoryName as keyof typeof WRITTEN_CATEGORY_IDS

    ] ?? '';



  const user = input.user;

  const countryId = user?.country_id ?? '';

  const tagFields = formatTagFieldsForApi(input.tags ?? []);



  return {

    blog_title: sanitizeInput(input.title).trim(),

    blog_status: input.blogStatus,

    blog_description: sanitizeBlogHtml(input.bodyHtml),

    category_id: categoryId === 0 ? '' : categoryId,

    category_name: categoryName,

    tag_id: tagFields.tag_id,

    tag_name: tagFields.tag_name,

    blog_cover_image: asText(input.blogCoverImage),

    author_address: buildAuthorAddress(user),

    author_bio: normalizePlainTextField(
      toPlainAuthorBio(input.authorBioHtml),
      'multiLine',
    ),

    author_district: user?.district ? String(user.district) : user?.city ? String(user.city) : '',

    author_district_id: user?.district_id ? String(user.district_id) : user?.city_id ? String(user.city_id) : '',

    author_country: countryId ? String(countryId) : '',

    author_country_id: countryId ? String(countryId) : '',

    author_gender: String(user?.gender ?? ''),

    author_img: resolveAuthorImg(user),

    author_name: user?.screen_name ?? '',

    author_state: user?.state ? String(user.state) : '',

    author_state_id: user?.state_id ? String(user.state_id) : '',

    author_user_id: user ? String(user.userId ?? '') : '',

    author_user_mbp_id: user?.my_bharat_id ? String(user.my_bharat_id) : '',

    is_admin: 0,

  };

}

const DEFAULT_CREATE_COVER = '/blogs/blog_images/blog6_1786097999.webp';
const DEFAULT_CREATE_CATEGORY = 'Volunteering';

/**
 * post-blog's queue worker drops incomplete creates. Fill the fields duplicate
 * already sends so Save as Draft actually inserts.
 */
export function ensurePostableBlogPayload(
  payload: CreateBlogPayload,
): CreateBlogPayload {
  const categoryName = asText(payload.category_name) || DEFAULT_CREATE_CATEGORY;
  const mappedId = WRITTEN_CATEGORY_IDS[categoryName];
  const hasCategoryId =
    payload.category_id !== '' &&
    payload.category_id != null &&
    Number(payload.category_id) !== 0;
  return {
    ...payload,
    blog_description: asText(payload.blog_description) || '<p></p>',
    category_name: categoryName,
    category_id: hasCategoryId ? payload.category_id : mappedId ?? 1,
    blog_cover_image: asText(payload.blog_cover_image) || DEFAULT_CREATE_COVER,
  };
}



export type WrittenStoryBlogUpdateInput = Pick<
  WrittenStoryBlogInput,
  | 'title'
  | 'bodyHtml'
  | 'category'
  | 'blogCoverImage'
  | 'user'
  | 'authorBioHtml'
> & {
  blogId: number | string;
  /** Country name for update-my-blog (`India`). Numeric ids fall back to India. */
  authorCountry?: string;
  authorState?: string;
  authorDistrict?: string;
  blogStatus:
    | typeof BLOG_MODERATION_STATUS.pending
    | typeof BLOG_MODERATION_STATUS.draft
    | typeof BLOG_MODERATION_STATUS.unpublished;
};

const DEFAULT_UPDATE_AUTHOR_COUNTRY = 'India';

function toAuthorCountryName(value?: string | number): string {
  const text = asText(value);
  if (!text || /^\d+$/.test(text)) return DEFAULT_UPDATE_AUTHOR_COUNTRY;
  return text;
}

/**
 * Map the edit form → POST /update-my-blog body (WP contract).
 * Omits `author_name` and `posted_date`.
 */
export function mapWrittenStoryToUpdateBlog(
  input: WrittenStoryBlogUpdateInput,
): UpdateBlogContentPayload {
  return {
    blog_id: Number(input.blogId),
    blog_title: sanitizeInput(input.title).trim(),
    blog_description: sanitizeBlogHtml(input.bodyHtml),
    blog_cover_image: asText(input.blogCoverImage),
    category_name: input.category.trim(),
    author_country: toAuthorCountryName(input.authorCountry),
    author_state: asText(input.authorState) || asText(input.user?.state),
    author_district:
      asText(input.authorDistrict) ||
      asText(input.user?.district) ||
      asText(input.user?.city),
    author_bio: normalizePlainTextField(
      toPlainAuthorBio(input.authorBioHtml),
      'multiLine',
    ),
    blog_status: input.blogStatus,
  };
}

