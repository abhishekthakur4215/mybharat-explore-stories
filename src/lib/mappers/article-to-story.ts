import { resolveArticleDateRaw } from "@/lib/datetime/ist";
import {
  BLOG_DESCRIPTION_MAX_LENGTH,
  buildCdnUrl,
} from "@/lib/api/blogs";
import {
  encodeArticleIdParam,
  resolveArticleIdParam,
} from "@/lib/id-crypto";
import { resolveArticleDetailId } from "@/lib/mappers/article-to-moderation";
import {
  formatBlogDate,
  stripHtml,
  truncateText,
  truncateWords,
} from "@/lib/mappers/blog-to-story";
import { formatMasterName } from "@/lib/api/states-districts";
import { firstNonEmpty } from "@/lib/strings";
import type { ArticleApiItem } from "@/types/articles";
import type { BlogStoryCard } from "@/types/blog";

export const DEFAULT_ARTICLE_TAG = "Article";

export { resolveArticleDetailId };

// Match an image extension at the end, with or without the leading dot. Some
// uploaded paths omit the dot (e.g. `..._1793264473webp`) but still point at a
// real CDN image.
const IMAGE_PATH_PATTERN = /\.?(jpe?g|png|webp|gif|avif|bmp|svg)(\?|#|$)/i;

function looksLikeImagePath(path: string): boolean {
  if (!path) return false;
  const normalized = path.trim();
  if (!normalized) return false;
  if (/^(null|undefined|none)$/i.test(normalized)) return false;
  if (IMAGE_PATH_PATTERN.test(normalized)) return true;
  // Paths under known image folders are images even without a clean extension.
  if (
    /\/(blog_images|article_images|articles|blogs|images|covers?|media)\//i.test(
      normalized,
    )
  ) {
    return true;
  }
  return false;
}

/** Internal detail route for published articles. */
export function buildArticleDetailHref(articleId: string | number): string {
  const id = String(articleId).trim();
  if (!id || id === "undefined" || id === "null") {
    return "#";
  }

  const numericId = resolveArticleIdParam(id);
  if (numericId > 0) {
    return `/articles/${encodeArticleIdParam(numericId)}`;
  }

  return `/articles/${encodeURIComponent(id)}`;
}

export function resolveArticleCover(item: ArticleApiItem): string {
  const candidates = [
    item.article_cover_image,
    item.cover_image,
    item.article_upload_path,
  ];
  for (const candidate of candidates) {
    const path = firstNonEmpty(candidate);
    if (!path || !looksLikeImagePath(path)) continue;
    return buildCdnUrl(path, '');
  }
  return '';
}

/** Map a published article → Featured Youth Stories card shape. */
export function mapArticleItemToCard(
  item: ArticleApiItem,
  options: { descriptionMaxWords?: number } = {},
): BlogStoryCard | null {
  const title = firstNonEmpty(item.title, item.article_title);
  if (!title) return null;

  const detailId = resolveArticleDetailId(item);
  if (!detailId) return null;

  const summaryHtml = firstNonEmpty(
    (item as unknown as { short_description?: string }).short_description,
    (item as unknown as { shortDescription?: string }).shortDescription,
    item.article_summary,
    item.summary,
    item.article_description,
    item.content,
  );
  const plainDescription = stripHtml(summaryHtml);
  const description =
    options.descriptionMaxWords === undefined
      ? truncateText(plainDescription, BLOG_DESCRIPTION_MAX_LENGTH)
      : truncateWords(plainDescription, options.descriptionMaxWords);
  const dateRaw = resolveArticleDateRaw(item);
  const district = firstNonEmpty(item.author_district, item.district_name);
  const state = firstNonEmpty(item.author_state, item.state_name);
  const formattedDistrict = district ? formatMasterName(district) : "";
  const formattedState = state ? formatMasterName(state) : "";
  const location =
    formattedDistrict && formattedState
      ? formattedDistrict.toLowerCase() === formattedState.toLowerCase()
        ? formattedState
        : `${formattedDistrict}, ${formattedState}`
      : formattedDistrict || formattedState;

  return {
    id: `article-${detailId}`,
    tag: firstNonEmpty(
      item.category_name,
      item.category,
      item.tag_name,
      DEFAULT_ARTICLE_TAG,
    ),
    title,
    description,
    author: firstNonEmpty(item.authorName, item.author_name, "MY Bharat"),
    authorState: formattedState || undefined,
    date: dateRaw ? formatBlogDate(dateRaw) : "—",
    imageSrc: resolveArticleCover(item),
    imageAlt: title,
    location: location || undefined,
    href: buildArticleDetailHref(detailId),
  };
}
