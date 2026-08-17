import { buildCdnUrl } from '@/lib/api/blogs';
import { resolveArticleDateRaw } from '@/lib/datetime/ist';
import { formatEngagementCount } from '@/lib/mappers/article-to-admin-row';
import { htmlToBodyBlocks, htmlToParagraphs } from '@/lib/mappers/blog-to-detail';
import { resolveAuthorBioForDisplay } from '@/lib/mappers/author-bio-display';
import {
  DEFAULT_ARTICLE_TAG,
  resolveArticleCover,
  resolveArticleDetailId,
} from '@/lib/mappers/article-to-story';
import { resolveArticleFeaturedId } from '@/lib/mappers/article-to-moderation';
import { parseTagNamesFromApi } from '@/lib/mappers/tag-fields';
import {
  formatBlogDate,
  stripHtml,
} from '@/lib/mappers/blog-to-story';
import { firstNonEmpty } from '@/lib/strings';
import type { ArticleApiItem } from '@/types/articles';
import type { DetailBodyBlock, DetailPageContent } from '@/types/detail';

/** Map article API item → story detail page content (loads from DB fields). */
export function mapArticleItemToDetailContent(
  item: ArticleApiItem,
): DetailPageContent | null {
  const title = firstNonEmpty(item.title, item.article_title);
  if (!title) return null;

  const detailId = resolveArticleDetailId(item);
  if (!detailId) return null;

  const bodyHtml = firstNonEmpty(
    item.article_description,
    item.content,
    item.article_summary,
    item.summary,
  );
  const html = bodyHtml;
  const bodyBlocks = htmlToBodyBlocks(html);
  const paragraphs =
    bodyBlocks.length > 0
      ? bodyBlocks
          .filter(
            (
              block,
            ): block is Extract<DetailBodyBlock, { type: 'paragraph' }> =>
              block.type === 'paragraph',
          )
          .map((block) => block.text)
      : htmlToParagraphs(html);
  const summaryText = stripHtml(
    firstNonEmpty(
      item.short_description,
      (item as unknown as { shortDescription?: string }).shortDescription,
      item.article_summary,
      item.summary,
    ),
  );
  const intro = summaryText || stripHtml(paragraphs[0] || title);
  const dateRaw = resolveArticleDateRaw(item);
  const tag = firstNonEmpty(
    item.category_name,
    item.category,
    item.tag_name,
    DEFAULT_ARTICLE_TAG,
  );
  const rawAuthorBio = item.author_bio?.trim()
    ? stripHtml(item.author_bio).trim()
    : '';
  const bodyPlain = paragraphs.join(' ').replace(/\s+/g, ' ').trim();
  const authorBio = resolveAuthorBioForDisplay(rawAuthorBio, bodyPlain, summaryText);
  const authorImageSrc = item.author_img?.trim()
    ? buildCdnUrl(item.author_img.trim())
    : undefined;

  const likeCount = item.engagement?.like_count ?? 0;
  const viewCount = item.engagement?.view_count ?? 0;
  const featuredId = resolveArticleFeaturedId(item);
  const tagNames = parseTagNamesFromApi(item);
  const engagementArticleId =
    featuredId != null ? String(featuredId) : detailId;

  return {
    id: detailId,
    type: 'story',
    typeLabel: 'Written Story',
    tag,
    tags: tagNames.length > 0 ? tagNames : [tag],
    title,
    description: intro,
    body: paragraphs.length > 0 ? paragraphs : [intro],
    bodyBlocks:
      bodyBlocks.length > 0
        ? bodyBlocks
        : [{ type: 'paragraph', text: intro }],
    author: firstNonEmpty(item.authorName, item.author_name, 'MY Bharat'),
    location: firstNonEmpty(
      item.author_district,
      item.author_state,
      'India',
    ),
    date: dateRaw ? formatBlogDate(dateRaw) : '—',
    likes: formatEngagementCount(likeCount),
    views: formatEngagementCount(viewCount),
    likedByMe: Boolean(item.engagement?.liked_by_me),
    enableArticleEngagement: true,
    engagementArticleId,
    authorBio,
    authorImageSrc,
    imageSrc: resolveArticleCover(item),
    imageAlt: title,
    heroMediaType: 'image',
    relatedIds: [],
    status: item.article_status ?? item.status,
  };
}
