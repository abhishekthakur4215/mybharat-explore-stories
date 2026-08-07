import type { BlogApiItem, CreateBlogPayload } from '@/types/blog';

function todayIsoDate(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function asText(value: unknown, fallback = ''): string {
  if (value == null) return fallback;
  const text = String(value).trim();
  return text || fallback;
}

/**
 * Preserve WP category_id as-is (number, numeric string, or empty string).
 */
function mapCategoryId(
  value: BlogApiItem['category_id'],
): number | string {
  if (value === '' || value == null) return '';
  return value;
}

/**
 * Map an existing WP blog → POST /post-blog payload (full create shape).
 * Pass `blogStatus` to override (e.g. `4` for duplicate-as-draft).
 * Pass `useTodayPostedDate` so duplicate drafts get today's posted_date.
 */
export function mapBlogApiToCreatePayload(
  item: BlogApiItem,
  options?: { blogStatus?: number; useTodayPostedDate?: boolean },
): CreateBlogPayload {
  const title = asText(item.blog_title, 'Untitled');

  const payload: CreateBlogPayload = {
    blog_title: title,
    blog_status:
      options?.blogStatus !== undefined
        ? options.blogStatus
        : Number(item.blog_status) || 3,
    blog_description: item.blog_description ?? '',
    category_id: mapCategoryId(item.category_id),
    category_name: asText(item.category_name),
    blog_cover_image: asText(item.blog_cover_image),
    author_address: asText(item.author_address),
    author_bio: item.author_bio ?? '',
    author_city: asText(item.author_city),
    author_city_id: item.author_city_id ?? '',
    author_country: asText(item.author_country),
    author_country_id: item.author_country_id ?? '',
    author_gender: asText(item.author_gender),
    author_img: asText(item.author_img),
    author_name: asText(item.author_name),
    author_state: asText(item.author_state),
    author_state_id: item.author_state_id ?? '',
    author_user_id: item.author_user_id ?? '',
    author_user_mbp_id: asText(item.author_user_mbp_id),
    is_admin: typeof item.is_admin === 'number' ? item.is_admin : 0,
  };

  if (options?.useTodayPostedDate) {
    payload.posted_date = todayIsoDate();
  } else if (item.posted_date?.trim()) {
    payload.posted_date = item.posted_date.trim();
  }

  return payload;
}
