import type { BlogEngagement, BlogLikeMutation } from '@/types/blog';

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function extractMessage(json: unknown, fallback: string): string {
  const record = asRecord(json);
  const message = record?.message;
  if (typeof message === 'string' && message.trim()) return message.trim();
  if (message && typeof message === 'object') {
    const parts = Object.values(message as Record<string, unknown>).flatMap(
      (value) => {
        if (typeof value === 'string' && value.trim()) return [value.trim()];
        if (Array.isArray(value)) {
          return value.filter(
            (item): item is string =>
              typeof item === 'string' && item.trim().length > 0,
          );
        }
        return [];
      },
    );
    if (parts.length) return parts.join(' · ');
  }
  return fallback;
}

const LIKE_COUNT_KEYS = [
  'like_count',
  'likes_count',
  'likeCount',
  'likesCount',
  'likes',
  'total_likes',
  'total_like',
  'totalLikes',
  'blog_likes',
  'blog_like_count',
  'no_of_likes',
  'like',
] as const;

const VIEW_COUNT_KEYS = [
  'view_count',
  'views_count',
  'viewCount',
  'viewsCount',
  'views',
  'total_views',
  'total_view',
  'totalViews',
  'blog_views',
  'blog_view_count',
  'no_of_views',
  'view',
] as const;

const LIKED_KEYS = [
  'liked_by_me',
  'likedByMe',
  'liked',
  'is_liked',
  'isLiked',
  'isLike',
  'is_like',
  'user_liked',
  'userLiked',
  'has_liked',
  'hasLiked',
  'liked_status',
  'like_status',
  'likeStatus',
  'liked_by_current_user',
  'already_liked',
  'user_like',
] as const;

function parseMaybeJson(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  if (!trimmed || (trimmed[0] !== '{' && trimmed[0] !== '[')) return value;
  try {
    return JSON.parse(trimmed);
  } catch {
    return value;
  }
}

function hasEngagementFields(record: Record<string, unknown>): boolean {
  return (
    LIKE_COUNT_KEYS.some((key) => key in record) ||
    VIEW_COUNT_KEYS.some((key) => key in record) ||
    LIKED_KEYS.some((key) => key in record)
  );
}

function recordBlogId(record: Record<string, unknown>): number | undefined {
  const raw = record.blog_id ?? record.id;
  const id = Number(raw);
  return Number.isFinite(id) && id >= 1 ? Math.trunc(id) : undefined;
}

/** Walk WP envelopes (`data`, keyed ids, nested arrays) to find one blog row. */
function findEngagementRecord(
  value: unknown,
  blogId: number,
  depth = 0,
): Record<string, unknown> | null {
  if (depth > 6 || value == null) return null;
  const unpacked = parseMaybeJson(value);

  if (Array.isArray(unpacked)) {
    let fallback: Record<string, unknown> | null = null;
    for (const item of unpacked) {
      const found = findEngagementRecord(item, blogId, depth + 1);
      if (!found) continue;
      const foundId = recordBlogId(found);
      if (foundId === blogId) return found;
      fallback ??= found;
    }
    return fallback;
  }

  const record = asRecord(unpacked);
  if (!record) return null;

  if (hasEngagementFields(record)) {
    const foundId = recordBlogId(record);
    if (foundId === undefined || foundId === blogId) return record;
  }

  const keyed = record[String(blogId)] ?? record[blogId];
  if (keyed != null) {
    const found = findEngagementRecord(keyed, blogId, depth + 1);
    if (found) return found;
  }

  for (const [key, nested] of Object.entries(record)) {
    if (key === 'message' || key === 'error_code' || key === 'errors') continue;
    const found = findEngagementRecord(nested, blogId, depth + 1);
    if (found) return found;
  }

  return null;
}

function readItemsArray(json: unknown): unknown[] | null {
  const root = asRecord(json);
  const data = asRecord(root?.data);
  const items = data?.items ?? root?.items;
  return Array.isArray(items) ? items : null;
}

function unwrapBlogPayload(
  json: unknown,
  blogId: number,
): Record<string, unknown> {
  const found = findEngagementRecord(json, blogId);
  if (found) return found;

  const items = readItemsArray(json);
  if (items) {
    const matched = items.find((item) => {
      const rec = asRecord(item);
      return rec != null && recordBlogId(rec) === blogId;
    });
    const fromItems = asRecord(matched ?? items[0]);
    if (fromItems) return fromItems;
  }

  return asRecord(json) ?? {};
}

function numericFromUnknown(raw: unknown): number | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  if (typeof raw === 'object') {
    const nested = asRecord(raw);
    if (!nested) return undefined;
    return readOptionalCount(nested, [
      'count',
      'total',
      'value',
      ...LIKE_COUNT_KEYS,
      ...VIEW_COUNT_KEYS,
    ]);
  }
  const value = Number(raw);
  return Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : undefined;
}

function readOptionalCount(
  record: Record<string, unknown>,
  keys: readonly string[],
): number | undefined {
  for (const key of keys) {
    const value = numericFromUnknown(record[key]);
    if (value !== undefined) return value;
  }
  return undefined;
}

function readFuzzyCount(
  record: Record<string, unknown>,
  keys: readonly string[],
  kind: 'like' | 'view',
): number | undefined {
  const explicit = readOptionalCount(record, keys);
  if (explicit !== undefined) return explicit;

  const likedName = /liked|islike|has_like|user_like|like_status|likestatus/i;
  for (const [key, raw] of Object.entries(record)) {
    if (kind === 'like') {
      if (!/like/i.test(key) || likedName.test(key)) continue;
    } else if (!/view/i.test(key)) {
      continue;
    }
    const value = numericFromUnknown(raw);
    if (value !== undefined) return value;
  }
  return undefined;
}

function readCount(
  record: Record<string, unknown>,
  keys: readonly string[],
  kind: 'like' | 'view',
): number {
  return readFuzzyCount(record, keys, kind) ?? 0;
}

function readLiked(record: Record<string, unknown>): boolean | undefined {
  for (const key of LIKED_KEYS) {
    if (!(key in record)) continue;
    const raw = record[key];
    if (typeof raw === 'boolean') return raw;
    if (raw === 1 || raw === '1' || raw === 'true' || raw === 'yes') return true;
    if (raw === 0 || raw === '0' || raw === 'false' || raw === 'no') return false;
    return Boolean(raw);
  }
  return undefined;
}

export function normalizeBlogEngagement(
  json: unknown,
  blogId: number,
): BlogEngagement {
  const data = unwrapBlogPayload(json, blogId);
  const liked = readLiked(data);
  const normalized: BlogEngagement = {
    blog_id: recordBlogId(data) ?? blogId,
    view_count: readCount(data, VIEW_COUNT_KEYS, 'view'),
    like_count: readCount(data, LIKE_COUNT_KEYS, 'like'),
    liked_by_me: liked ?? false,
  };

  if (process.env.NODE_ENV !== 'production') {
    console.info(
      '[blogs] fetch-blog-engagement parsed',
      normalized,
      'raw',
      JSON.stringify(json),
    );
  }

  return normalized;
}

export function normalizeBlogLikeMutation(
  json: unknown,
  blogId: number,
  likedByMe: boolean,
): BlogLikeMutation {
  const data = unwrapBlogPayload(json, blogId);
  const liked = readLiked(data);
  const result: BlogLikeMutation = {
    blog_id: recordBlogId(data) ?? blogId,
    liked_by_me: liked ?? likedByMe,
  };
  const likeCount = readFuzzyCount(data, LIKE_COUNT_KEYS, 'like');
  if (likeCount !== undefined) result.like_count = likeCount;
  const viewCount = readFuzzyCount(data, VIEW_COUNT_KEYS, 'view');
  if (viewCount !== undefined) result.view_count = viewCount;
  return result;
}