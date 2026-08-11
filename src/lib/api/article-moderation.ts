/**
 * Articles microservice moderation listing for Pending / Approved queues.
 *
 * POST /articles payloads:
 * - Pending:  `{ page, offset: 20, article_status: 3 }`
 * - Approved: `{ page, offset: 20, article_status: 1 }`
 */
import {
  ARTICLES_DEFAULT_PAGE_SIZE,
  ARTICLES_MAX_PAGE_SIZE,
  isArticlesApiConfigured,
} from '@/lib/api/articles-config';
import {
  fetchArticleModerationKpi,
  listArticles,
  updateArticleModerationStatus as updateArticleModerationStatusRequest,
} from '@/lib/api/articles';
import { loadLocationContext } from '@/lib/mappers/location-context';
import { firstNonEmpty } from '@/lib/strings';
import {
  ARTICLE_MODERATION_STATUS,
  mapArticlesToModerationRows,
} from '@/lib/mappers/article-to-moderation';
import type { ModerationSubmissionRow } from '@/types/moderation';

export type ArticleModerationQueue = 'pending' | 'approved';

/** API `article_status` codes for each moderation queue. */
export const ARTICLE_QUEUE_STATUS: Record<ArticleModerationQueue, number> = {
  pending: ARTICLE_MODERATION_STATUS.pending, // 3
  approved: ARTICLE_MODERATION_STATUS.published, // 1
};

export type FetchArticleModerationRowsParams = {
  queue: ArticleModerationQueue;
  /** Optional title filter (maps to `article_title`). */
  title?: string;
  /** Optional category filter. */
  category?: string;
  /** Optional author name filter (maps to `author_name`). */
  authorName?: string;
  /** Optional MBP ID filter (maps to `author_user_mbp_id`). */
  mbpId?: string;
  page?: number;
  /** Maps to API `offset` (page size). Defaults to 20. */
  pageSize?: number;
  token?: string;
};

/**
 * Load article rows for a moderation queue.
 * Sends `{ page, offset, article_status }` to POST /articles.
 */
export async function fetchArticleModerationRows(
  params: FetchArticleModerationRowsParams,
): Promise<{ rows: ModerationSubmissionRow[]; total: number }> {
  if (!isArticlesApiConfigured()) {
    return { rows: [], total: 0 };
  }

  const page = Math.max(1, Math.floor(params.page ?? 1));
  const pageSize = Math.min(
    ARTICLES_MAX_PAGE_SIZE,
    Math.max(
      1,
      Math.floor(params.pageSize ?? ARTICLES_DEFAULT_PAGE_SIZE),
    ),
  );

  const result = await listArticles(
    {
      page,
      offset: pageSize,
      article_status: ARTICLE_QUEUE_STATUS[params.queue],
      article_title: params.title,
      category_name: params.category,
      author_name: params.authorName,
      author_user_mbp_id: params.mbpId,
    },
    { token: params.token },
  );

  const locationContext = await loadLocationContext(
    result.data.map((item) => ({
      stateName: firstNonEmpty(item.state_name, item.author_state),
      districtName: firstNonEmpty(item.district_name, item.author_district),
      stateId: item.author_state_id,
      districtId: item.author_district_id,
    })),
  );

  return {
    rows: mapArticlesToModerationRows(result.data, params.queue, {
      states: locationContext.states,
      districts: locationContext.districts,
    }),
    total: result.meta.total,
  };
}

export { fetchArticleModerationKpi };

function resolveModerationArticleId(id: string | number): number {
  const cleanId = String(id).split('?')[0]?.split('#')[0]?.trim() ?? '';
  if (!cleanId || cleanId === 'undefined' || cleanId === 'null') {
    throw new Error('Article id is missing or invalid.');
  }
  const numericId = Number(cleanId);
  if (!Number.isFinite(numericId) || numericId < 1) {
    throw new Error('Article id is missing or invalid.');
  }
  return Math.trunc(numericId);
}

/** POST /articles/update-article — approve or reject by status code only. */
export async function updateArticleModerationStatus(
  payload: {
    article_id: number;
    article_status: 1 | 2;
    rejection_reason?: string;
    rejection_description?: string;
  },
  options?: { token?: string },
): Promise<void> {
  if (!isArticlesApiConfigured()) {
    throw new Error('Articles API is not configured');
  }

  await updateArticleModerationStatusRequest(payload, options);
}

export async function approveArticle(params: {
  articleId: number | string;
  token?: string;
}): Promise<void> {
  await updateArticleModerationStatus(
    {
      article_id: resolveModerationArticleId(params.articleId),
      article_status: ARTICLE_MODERATION_STATUS.published,
    },
    { token: params.token },
  );
}

export async function rejectArticle(params: {
  articleId: number | string;
  reason?: string;
  description?: string;
  token?: string;
}): Promise<void> {
  const rejectionReason = params.reason?.trim() || 'Rejected';
  const rejectionDescription = params.description?.trim();

  await updateArticleModerationStatus(
    {
      article_id: resolveModerationArticleId(params.articleId),
      article_status: ARTICLE_MODERATION_STATUS.rejected,
      rejection_reason: rejectionReason,
      ...(rejectionDescription
        ? { rejection_description: rejectionDescription }
        : {}),
    },
    { token: params.token },
  );
}
