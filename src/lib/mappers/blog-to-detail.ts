import {
  BLOG_FALLBACK_IMAGE,
  BLOG_PUBLISHED_STATUS,
  DEFAULT_BLOG_TAG,
  buildCdnUrl,
} from '@/lib/api/blogs';
import {
  formatBlogDate,
  formatBlogLocation,
  stripHtml,
} from '@/lib/mappers/blog-to-story';
import { firstNonEmpty } from '@/lib/strings';
import type { BlogApiItem } from '@/types/blog';
import type { DetailBodyBlock, DetailPageContent } from '@/types/detail';

/** A blank editor line, kept so the detail page spacing matches what was typed. */
const EMPTY_PARAGRAPH = '<p><br></p>';

/** Keep each line in its own `<p>` so lines do not run together; headings stay as they are. */
function wrapParagraph(line: string): string {
  return /^<h[1-6]\b/i.test(line) ? line : `<p>${line}</p>`;
}

export function htmlToParagraphs(html: string): string[] {
  if (!html || !html.trim()) return [];

  const blocks: string[] = [];
  // Keep lists and blockquotes intact — splitting on </li> destroys list structure
  // and creates huge gaps when each item becomes a flex sibling on the detail page.
  const parts = html.split(
    /(<blockquote\b[\s\S]*?<\/blockquote>|<ul\b[\s\S]*?<\/ul>|<ol\b[\s\S]*?<\/ol>)/gi,
  );

  for (const part of parts) {
    if (!part || !part.trim()) continue;

    if (/^<(blockquote|ul|ol)\b/i.test(part)) {
      blocks.push(part.trim());
      continue;
    }

    const withBreaks = part
      .replace(/<\/p>/gi, '\n')
      .replace(/<\/div>/gi, '\n')
      .replace(/<\/(h[1-6])>/gi, '</$1>\n')
      .replace(/<br\s*\/?>/gi, '<br>');

    if (/<[a-z][\s\S]*>/i.test(part)) {
      const rawLines = withBreaks.split('\n');
      for (let i = 0; i < rawLines.length; i++) {
        const line = rawLines[i].replace(/^<(?:p|div)\b[^>]*>/gi, '').trim();
        if (line) {
          blocks.push(wrapParagraph(line));
        } else if (i < rawLines.length - 1 && blocks.length > 0) {
          blocks.push(EMPTY_PARAGRAPH);
        }
      }
    } else {
      for (const line of stripHtml(withBreaks).split('\n')) {
        const trimmed = line.trim();
        if (trimmed) blocks.push(wrapParagraph(trimmed));
      }
    }
  }

  return blocks.length > 0 ? blocks : [html];
}

/**
 * Collapse back-to-back lists of the same type into one list.
 * TipTap / partial selection can emit `<ul/><ul/>` per line; the viewer flex
 * layout then adds huge gaps between each single-item list.
 */
export function mergeAdjacentLists(html: string): string {
  let prev = '';
  let cur = html;
  while (cur !== prev) {
    prev = cur;
    cur = cur
      .replace(/<\/ul>\s*<ul(?:\s[^>]*)?>/gi, '')
      .replace(/<\/ol>\s*<ol(?:\s[^>]*)?>/gi, '');
  }
  return cur;
}

/** Join consecutive text blocks so lists are not split across flex siblings. */
export function coalesceDetailBodyBlocks(
  blocks: DetailBodyBlock[],
): DetailBodyBlock[] {
  const out: DetailBodyBlock[] = [];
  let htmlBuf = '';

  const flush = () => {
    if (!htmlBuf) return;
    out.push({ type: 'paragraph', text: mergeAdjacentLists(htmlBuf) });
    htmlBuf = '';
  };

  for (const block of blocks) {
    if (block.type === 'image') {
      flush();
      out.push(block);
    } else {
      htmlBuf += block.text;
    }
  }
  flush();
  return out;
}

export function isMeaningfulDetailHtml(html: string): boolean {
  return Boolean(stripHtml(html).replace(/\u00a0/g, ' ').trim());
}

export function isMeaningfulDetailBodyBlock(block: DetailBodyBlock): boolean {
  if (block.type === 'image') return Boolean(block.src.trim());
  return isMeaningfulDetailHtml(block.text);
}

/** Drop empty paragraphs so “About This Story” is not shown without content. */
export function filterEmptyDetailBodyBlocks(
  blocks: DetailBodyBlock[],
): DetailBodyBlock[] {
  return blocks.filter(isMeaningfulDetailBodyBlock);
}

/**
 * If the teaser under the title is the same as the first body paragraph,
 * omit that paragraph so the article is not shown twice.
 */
export function omitLeadingDuplicateDescription(
  blocks: DetailBodyBlock[],
  description: string,
): DetailBodyBlock[] {
  const descPlain = stripHtml(description).toLowerCase();
  if (!descPlain || blocks.length === 0) return blocks;

  const first = blocks[0];
  if (first.type !== 'paragraph') return blocks;
  if (stripHtml(first.text).toLowerCase() !== descPlain) return blocks;
  return blocks.slice(1);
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
    if (!part || !part.trim()) continue;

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

  return coalesceDetailBodyBlocks(blocks);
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
  const shortDesc = stripHtml(
    (item as unknown as { short_description?: string; shortDescription?: string })
      .short_description ??
      (item as unknown as { short_description?: string; shortDescription?: string })
        .shortDescription ??
      '',
  ).trim();
  const firstPara = stripHtml(
    paragraphs[0] ?? item.blog_description ?? '',
  ).trim();
  const intro = shortDesc || firstPara;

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
    description: intro,
    body: paragraphs,
    bodyBlocks,
    author: item.author_name?.trim() || 'MY Bharat',
    location: formatBlogLocation(item) || 'India',
    date: formatBlogDate(item.posted_date),
    likes: '',
    enableBlogEngagement: true,
    engagementBlogId: id,
    authorBio,
    authorImageSrc,
    imageSrc: buildCdnUrl(item.blog_cover_image, BLOG_FALLBACK_IMAGE),
    imageAlt: title,
    heroMediaType: 'image',
    relatedIds,
    status: item.blog_status ?? (item as unknown as { status?: string | number }).status,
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
