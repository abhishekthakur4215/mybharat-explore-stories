import { todayIstIsoDate } from '@/lib/datetime/ist';
import type { MediaUploadFile } from "@/data/reel-media-form";
import { BLOG_FALLBACK_IMAGE, buildCdnUrl } from "@/lib/api/blogs";
import {
  formatTagFieldsForApi,
  parseTagNamesFromApi,
} from "@/lib/mappers/tag-fields";
import { toPlainAuthorBio } from "@/lib/validation/written-story";
import type { BlogApiItem, CreateBlogPayload } from "@/types/blog";

function todayIsoDate(now = new Date()): string {
  return todayIstIsoDate(now);
}

function toPostedDate(raw?: string | null): string {
  if (!raw?.trim()) return "";
  const value = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10);
  return todayIstIsoDate(new Date(value));
}

function asText(value: unknown, fallback = ""): string {
  if (value == null) return fallback;
  const text = String(value).trim();
  return text || fallback;
}

/**
 * Preserve WP category_id as-is (number, numeric string, or empty string).
 */
function mapCategoryId(value: BlogApiItem["category_id"]): number | string {
  if (value === "" || value == null) return "";
  return value;
}

function resolveBlogStateLabel(item: BlogApiItem): string {
  return asText(item.author_state) || asText(item.state);
}

function resolveBlogDistrictLabel(item: BlogApiItem): string {
  return (
    asText(item.author_district ?? item.author_city) || asText(item.district)
  );
}

export type BlogFormPrefill = {
  title: string;
  bodyHtml: string;
  category: string;
  tags: string[];
  authorBio: string;
  authorName: string;
  publishDate: string;
  blogCoverImagePath: string;
  authorStateId: number;
  authorCityId: number;
  blogStatus: number;
};

/** Map fetch-blog-details item → create-form field defaults for edit prefill. */
export function mapBlogApiToFormPrefill(item: BlogApiItem): BlogFormPrefill {
  const stateId = Number(item.author_state_id);
  const cityId = Number(item.author_district_id ?? item.author_city_id);
  return {
    title: asText(item.blog_title),
    bodyHtml: item.blog_description ?? "",
    category: asText(item.category_name),
    tags: parseTagNamesFromApi(item),
    authorBio: toPlainAuthorBio(item.author_bio ?? ""),
    authorName: asText(item.author_name),
    publishDate: toPostedDate(item.posted_date),
    blogCoverImagePath: asText(item.blog_cover_image),
    authorStateId: Number.isFinite(stateId) && stateId > 0 ? Math.trunc(stateId) : 0,
    authorCityId: Number.isFinite(cityId) && cityId > 0 ? Math.trunc(cityId) : 0,
    blogStatus: Number(item.blog_status) || 3,
  };
}

/**
 * Build a cover chip with thumbnail for the edit form when the blog
 * already has a cover image on CDN.
 */
export function existingCoverFileFromBlog(
  item: BlogApiItem,
): MediaUploadFile | null {
  const rawPath = asText(item.blog_cover_image);
  if (!rawPath) return null;

  const previewUrl = buildCdnUrl(rawPath, BLOG_FALLBACK_IMAGE);
  if (!previewUrl || previewUrl === BLOG_FALLBACK_IMAGE) return null;

  const fileName =
    rawPath.split("/").pop()?.split("?")[0]?.trim() || "cover.jpg";

  return {
    id: `existing-cover-${fileName}`,
    name: fileName,
    sizeLabel: "Uploaded",
    previewUrl,
  };
}

/**
 * Map an existing WP blog → POST /post-blog payload (full create shape).
 * Pass `blogStatus` to override (e.g. `4` for duplicate-as-draft).
 * Pass `useTodayPostedDate` so duplicate drafts get today's posted_date.
 */
export function mapBlogApiToCreatePayload(
  item: BlogApiItem,
  options?: {
    blogStatus?: number;
    useTodayPostedDate?: boolean;
    isDuplicate?: boolean;
  },
): CreateBlogPayload {
  let title = asText(item.blog_title, "Untitled");
  if (options?.isDuplicate && !title.toLowerCase().startsWith('copy of ')) {
    title = `Copy of ${title}`.slice(0, 100);
  }
  const tagFields = formatTagFieldsForApi(parseTagNamesFromApi(item));
  const stateLabel = resolveBlogStateLabel(item);
  const districtLabel = resolveBlogDistrictLabel(item);

  const payload: CreateBlogPayload = {
    blog_title: title,
    blog_status:
      options?.blogStatus !== undefined
        ? options.blogStatus
        : Number(item.blog_status) || 3,
    blog_description: item.blog_description ?? "",
    category_id: mapCategoryId(item.category_id),
    category_name: asText(item.category_name),
    tag_id: tagFields.tag_id,
    tag_name: tagFields.tag_name,
    blog_cover_image: asText(item.blog_cover_image),
    author_address: asText(item.author_address),
    author_bio: item.author_bio ?? "",
    author_district: districtLabel,
    author_district_id: item.author_district_id ?? item.author_city_id ?? "",
    author_country: asText(item.author_country),
    author_country_id: item.author_country_id ?? "",
    author_gender: asText(item.author_gender),
    author_img: asText(item.author_img),
    author_name: asText(item.author_name),
    author_state: stateLabel,
    author_state_id: item.author_state_id ?? "",
    author_user_id: item.author_user_id ?? "",
    author_user_mbp_id: asText(item.author_user_mbp_id),
    is_admin: typeof item.is_admin === "number" ? item.is_admin : 0,
  };

  if (options?.useTodayPostedDate) {
    payload.posted_date = todayIsoDate();
  } else if (item.posted_date?.trim()) {
    payload.posted_date = item.posted_date.trim();
  }

  return payload;
}
