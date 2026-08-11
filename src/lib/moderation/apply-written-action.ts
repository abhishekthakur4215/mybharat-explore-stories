'use client';

import {
  approveArticle,
  rejectArticle,
} from '@/lib/api/article-moderation';
import { isArticlesApiConfigured } from '@/lib/api/articles-config';
import {
  approveWrittenStory,
  rejectWrittenStory,
} from '@/lib/api/blog-moderation';
import { isBlogWpApiConfigured } from '@/lib/api/blog-moderation-config';
import type { ModerationSubmissionRow } from '@/types/moderation';

/**
 * Applies approve/reject for Written Stories and Articles via backend APIs when configured.
 * Non-supported types (or missing API config) skip the network call — caller keeps local UX.
 */
export async function applyModerationAction(params: {
  row: ModerationSubmissionRow;
  action: 'approve' | 'reject';
  reason?: string;
  description?: string;
  statusChangedBy?: string;
}): Promise<{ usedApi: boolean }> {
  const { row, action, reason, description, statusChangedBy } = params;

  if (row.contentType === 'written' && isBlogWpApiConfigured()) {
    if (action === 'approve') {
      await approveWrittenStory({
        blogId: row.sourceId,
        statusChangedBy,
      });
    } else {
      const rejectionReason = reason?.trim() || 'Rejected';
      const rejectionDescription = description?.trim();
      await rejectWrittenStory({
        blogId: row.sourceId,
        reason: rejectionDescription
          ? `${rejectionReason}: ${rejectionDescription}`
          : rejectionReason,
        statusChangedBy,
      });
    }
    return { usedApi: true };
  }

  if (row.contentType === 'article' && isArticlesApiConfigured()) {
    if (action === 'approve') {
      await approveArticle({ articleId: row.sourceId });
    } else {
      await rejectArticle({
        articleId: row.sourceId,
        reason,
        description,
      });
    }
    return { usedApi: true };
  }

  return { usedApi: false };
}

/** @deprecated Use `applyModerationAction`. */
export const applyWrittenModerationAction = applyModerationAction;
