import {
  BLOG_FALLBACK_IMAGE,
  BLOG_PUBLISHED_STATUS,
  DEFAULT_BLOG_TAG,
  buildCdnUrl,
} from '@/lib/api/blog-config';
import {
  formatBlogDate,
  stripHtml,
  truncateText,
} from '@/lib/mappers/blog-to-story';
import type { BlogApiItem } from '@/types/blog';
import type { DetailBodyBlock, DetailPageContent } from '@/types/detail';

function formatAuthorLocation(address?: string): string {
  if (!address?.trim()) return 'India';

  return address
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(', ');
}

export function htmlToParagraphs(html: string): string[] {
  const withBreaks = html
    .replace(/<\/p>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/li>/gi, '\n');

  return stripHtml(withBreaks)
    .split('\n')
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}

function extractImgAttr(tag: string, name: string): string {
  const doubleQuoted = tag.match(
    new RegExp(`${name}\\s*=\\s*"([^"]*)"`, 'i'),
  );
  if (doubleQuoted?.[1]) return doubleQuoted[1];

  const singleQuoted = tag.match(
    new RegExp(`${name}\\s*=\\s*'([^']*)'`, 'i'),
  );
  return singleQuoted?.[1] ?? '';
}

/** Keep paragraph text and inline `<img>` tags in document order. */
export function htmlToBodyBlocks(html: string): DetailBodyBlock[] {
  if (!html.trim()) return [];

  const blocks: DetailBodyBlock[] = [];
  const parts = html.split(/(<img\b[^>]*>)/gi);

  for (const part of parts) {
    if (!part) continue;

    if (/^<img\b/i.test(part)) {
      const src = extractImgAttr(part, 'src').trim();
      if (!src) continue;

      const alt = extractImgAttr(part, 'alt').trim();
      blocks.push({
        type: 'image',
        src: buildCdnUrl(src),
        alt,
      });
      continue;
    }

    for (const text of htmlToParagraphs(part)) {
      blocks.push({ type: 'paragraph', text });
    }
  }

  return blocks;
}

function getRelatedBlogIds(
  blogs: BlogApiItem[],
  currentId: string,
  limit = 3,
): string[] {
  return blogs
    .filter(
      (item) =>
        item.blog_status === BLOG_PUBLISHED_STATUS &&
        String(item.blog_id) !== currentId,
    )
    .sort(
      (left, right) =>
        new Date(right.posted_date).getTime() -
        new Date(left.posted_date).getTime(),
    )
    .slice(0, limit)
    .map((item) => String(item.blog_id));
}

function mapBlogItemToDetailCore(
  item: BlogApiItem,
  relatedIds: string[],
): DetailPageContent {
  const id = String(item.blog_id);
  const title = item.blog_title.trim();
  const bodyBlocks = htmlToBodyBlocks(item.blog_description ?? '');
  const paragraphs = bodyBlocks
    .filter(
      (block): block is Extract<DetailBodyBlock, { type: 'paragraph' }> =>
        block.type === 'paragraph',
    )
    .map((block) => block.text);
  const intro =
    paragraphs[0] ?? (stripHtml(item.blog_description ?? '') || title);

  const authorBio = item.author_bio?.trim()
    ? stripHtml(item.author_bio).trim() || undefined
    : undefined;
  const authorImageSrc = item.author_img?.trim()
    ? buildCdnUrl(item.author_img.trim())
    : undefined;

  return {
    id,
    type: 'story',
    typeLabel: 'Written Story',
    tag: item.category_name?.trim() || DEFAULT_BLOG_TAG,
    tags: item.category_name?.trim() ? [item.category_name.trim()] : [DEFAULT_BLOG_TAG],
    title,
    description: truncateText(intro, 200),
    body: paragraphs.length > 0 ? paragraphs : [intro],
    bodyBlocks:
      bodyBlocks.length > 0
        ? bodyBlocks
        : [{ type: 'paragraph', text: intro }],
    author: item.author_name?.trim() || 'MY Bharat',
    location: formatAuthorLocation(item.author_address),
    date: formatBlogDate(item.posted_date),
    likes: '',
    authorBio,
    authorImageSrc,
    imageSrc: buildCdnUrl(item.blog_cover_image, BLOG_FALLBACK_IMAGE),
    imageAlt: title,
    heroMediaType: 'image',
    relatedIds,
  };
}

export function mapBlogItemToDetailContent(
  item: BlogApiItem,
  allBlogs: BlogApiItem[],
): DetailPageContent {
  const relatedIds = getRelatedBlogIds(allBlogs, String(item.blog_id));
  const content = mapBlogItemToDetailCore(item, relatedIds);

  const relatedItems = relatedIds
    .map((relatedId) => {
      const related = allBlogs.find(
        (blog) => String(blog.blog_id) === relatedId,
      );
      return related
        ? mapBlogItemToDetailCore(related, [])
        : null;
    })
    .filter((entry): entry is DetailPageContent => entry !== null);

  return {
    ...content,
    relatedItems,
  };
}
