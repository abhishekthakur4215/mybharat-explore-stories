import { todayIstIsoDate } from '@/lib/datetime/ist';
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

function todayIsoDate(now = new Date()): string {
  return todayIstIsoDate(now);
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
    | typeof BLOG_MODERATION_STATUS.draft;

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



export type WrittenStoryBlogUpdateInput = Pick<
  WrittenStoryBlogInput,
  'title' | 'bodyHtml' | 'category' | 'tags' | 'authorBioHtml' | 'blogCoverImage' | 'blogStatus' | 'user'
> & {
  blogId: number | string;
};

/**
 * Map the edit form → POST /update-blog body. Sends only fields the form owns;
 * author profile details are left untouched on WP.
 */
export function mapWrittenStoryToUpdateBlog(
  input: WrittenStoryBlogUpdateInput,
): UpdateBlogContentPayload {
  const categoryName = input.category.trim();
  const categoryId =
    WRITTEN_CATEGORY_IDS[categoryName as keyof typeof WRITTEN_CATEGORY_IDS] ?? '';
  const statusChangedBy = input.user?.userId ? String(input.user.userId) : '';
  const tagFields = formatTagFieldsForApi(input.tags ?? []);

  return {
    blog_id: Number(input.blogId),
    blog_status: input.blogStatus,
    blog_title: sanitizeInput(input.title).trim(),
    blog_description: sanitizeBlogHtml(input.bodyHtml),
    author_bio: normalizePlainTextField(
      toPlainAuthorBio(input.authorBioHtml),
      'multiLine',
    ),
    blog_cover_image: asText(input.blogCoverImage),
    category_id: categoryId === 0 ? '' : categoryId,
    category_name: categoryName,
    tag_id: tagFields.tag_id,
    tag_name: tagFields.tag_name,
    posted_date: todayIsoDate(),
    ...(statusChangedBy ? { status_changed_by: statusChangedBy } : {}),
  };
}

