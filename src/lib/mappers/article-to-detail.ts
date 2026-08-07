import { buildCdnUrl } from '@/lib/api/blog-config';
import { htmlToBodyBlocks, htmlToParagraphs } from '@/lib/mappers/blog-to-detail';
import {
  DEFAULT_ARTICLE_TAG,
  resolveArticleCover,
  resolveArticleDetailId,
} from '@/lib/mappers/article-to-story';
import {
  formatBlogDate,
  stripHtml,
  truncateText,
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
    firstNonEmpty(item.summary, item.article_summary),
  );
  const intro = paragraphs[0] || summaryText || title;
  const dateRaw = firstNonEmpty(
    item.posted_date,
    item.publishedAt,
    item.createdAt,
  );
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
  /** Ignore author_bio when it is empty, huge, or a copy of the article body. */
  const authorBio =
    rawAuthorBio &&
    rawAuthorBio.length <= 480 &&
    !bodyPlain.toLowerCase().includes(rawAuthorBio.toLowerCase().slice(0, 80))
      ? rawAuthorBio
      : undefined;
  const authorImageSrc = item.author_img?.trim()
    ? buildCdnUrl(item.author_img.trim())
    : undefined;

  return {
    id: detailId,
    type: 'story',
    tag,
    tags: item.tags?.length ? item.tags : [tag],
    title,
    description: truncateText(intro, 200),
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
    likes: '',
    authorBio,
    authorImageSrc,
    imageSrc: resolveArticleCover(item),
    imageAlt: title,
    heroMediaType: 'image',
    relatedIds: [],
  };
}
