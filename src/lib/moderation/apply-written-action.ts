'use client';

import {
  approveArticle,
  rejectArticle,
  unpublishArticle,
} from '@/lib/api/articles';
import { isArticlesApiConfigured } from '@/lib/api/articles';
import {
  approveWrittenStory,
  rejectWrittenStory,
  unpublishWrittenStory,
} from '@/lib/api/blog-moderation';
import { isBlogWpApiConfigured } from '@/lib/api/blog-moderation';
import type { ModerationSubmissionRow } from '@/types/moderation';

export type ModerationAction =
  | 'approve'
  | 'reject'
  | 'publish'
  | 'unpublish';

/**
 * Applies approve/reject/publish/unpublish for Written Stories and Articles
 * via backend APIs when configured.
 * Non-supported types (or missing API config) skip the network call — caller keeps local UX.
 */
export async function applyModerationAction(params: {
  row: ModerationSubmissionRow;
  action: ModerationAction;
  reason?: string;
  description?: string;
  statusChangedBy?: string;
}): Promise<{ usedApi: boolean }> {
  const { row, action, reason, description, statusChangedBy } = params;

  if (row.contentType === 'written' && isBlogWpApiConfigured()) {
    if (action === 'approve' || action === 'publish') {
      await approveWrittenStory({
        blogId: row.sourceId,
        statusChangedBy,
      });
    } else if (action === 'unpublish') {
      await unpublishWrittenStory({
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
    if (action === 'approve' || action === 'publish') {
      await approveArticle({ articleId: row.sourceId });
    } else if (action === 'unpublish') {
      await unpublishArticle({ articleId: row.sourceId });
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
