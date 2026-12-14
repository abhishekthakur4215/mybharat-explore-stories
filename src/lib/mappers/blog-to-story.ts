import { formatIstDate } from '@/lib/datetime/ist';
import {
  BLOG_DESCRIPTION_MAX_LENGTH,
  BLOG_FALLBACK_IMAGE,
  BLOG_PUBLISHED_STATUS,
  DEFAULT_BLOG_TAG,
  buildBlogDetailHref,
  buildCdnUrl,
} from '@/lib/api/blogs';
import { formatMasterName } from '@/lib/api/states-districts';
import type { MasterState } from '@/lib/api/states-districts';
import type { BlogApiItem, BlogStoryCard } from '@/types/blog';

function cleanLocationPart(value?: string): string {
  const trimmed = value?.trim() ?? '';
  return trimmed ? formatMasterName(trimmed) : '';
}

/**
 * CDN listing now ships `state` / `district` (most rows have state only).
 * Display: "District, State" when both exist, otherwise whichever is present.
 */
export function formatBlogLocation(item: BlogApiItem): string {
  const district = cleanLocationPart(
    item.district || item.author_district || item.author_city,
  );
  const state = cleanLocationPart(item.state || item.author_state);
  if (district && state) {
    if (district.toLowerCase() === state.toLowerCase()) return state;
    return `${district}, ${state}`;
  }
  if (state) return state;
  if (district) return district;

  const address = item.author_address?.trim();
  if (!address) return '';
  return address
    .split(',')
    .map((part) => cleanLocationPart(part))
    .filter(Boolean)
    .join(', ');
}

export function formatBlogAuthorState(
  item: BlogApiItem,
  masterStates: readonly MasterState[] = [],
): string {
  const stateValues = [item.author_state, item.state];
  const stateName = cleanLocationPart(
    stateValues.find(
      (value) => value?.trim() && Number.isNaN(Number(value)),
    ),
  );
  if (stateName) return stateName;

  const stateId = [item.author_state_id, ...stateValues]
    .map(Number)
    .find((id) => Number.isInteger(id) && id > 0);
  if (stateId === undefined) return '';

  return cleanLocationPart(
    masterStates.find((state) => state.id === stateId)?.name,
  );
}

export function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function truncateText(
  text: string,
  max = BLOG_DESCRIPTION_MAX_LENGTH,
): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max).trimEnd()}…`;
}

export function truncateWords(text: string, maxWords: number): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const limit = Math.max(0, Math.floor(maxWords));
  if (words.length <= limit) return text;
  return `${words.slice(0, limit).join(' ')}…`;
}

export function formatBlogDate(isoDate: string): string {
  return formatIstDate(isoDate);
}

type BlogCardMapOptions = {
  masterStates?: readonly MasterState[];
  descriptionMaxWords?: number;
};

export function mapBlogItemToCard(
  item: BlogApiItem,
  options: BlogCardMapOptions = {},
): BlogStoryCard | null {
  const title = item.blog_title?.trim();
  if (!title) return null;

  const id = String(item.blog_id);
  const plainDescription = stripHtml(item.blog_description ?? '');
  const description =
    options.descriptionMaxWords === undefined
      ? truncateText(plainDescription)
      : truncateWords(plainDescription, options.descriptionMaxWords);
  const blogPostCode = item.blog_post_code;

  const location = formatBlogLocation(item) || undefined;
  const authorState =
    formatBlogAuthorState(item, options.masterStates) || undefined;

  return {
    id,
    tag: item.category_name?.trim() || DEFAULT_BLOG_TAG,
    title,
    description,
    author: item.author_name?.trim() || 'MY Bharat',
    authorState,
    date: formatBlogDate(item.posted_date),
    imageSrc: buildCdnUrl(item.blog_cover_image, BLOG_FALLBACK_IMAGE),
    imageAlt: title,
    location,
    blogPostCode,
    href: buildBlogDetailHref({ id, blogPostCode }),
  };
}

export function mapBlogItemsToCards(
  items: BlogApiItem[],
  options: BlogCardMapOptions = {},
): BlogStoryCard[] {
  return items
    .filter((item) => item.blog_status === BLOG_PUBLISHED_STATUS)
    .sort(
      (left, right) =>
        new Date(right.posted_date).getTime() -
        new Date(left.posted_date).getTime(),
    )
    .map((item) => mapBlogItemToCard(item, options))
    .filter((item): item is BlogStoryCard => item !== null);
}
