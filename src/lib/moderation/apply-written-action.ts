'use client';

import {
  approveWrittenStory,
  rejectWrittenStory,
} from '@/lib/api/blog-moderation';
import { isBlogWpApiConfigured } from '@/lib/api/blog-moderation-config';
import type { ModerationSubmissionRow } from '@/types/moderation';

/**
 * Applies approve/reject for Written Stories via WP update-blog when configured.
 * Non-written types (or missing WP config) skip the network call — caller keeps local UX.
 */
export async function applyWrittenModerationAction(params: {
  row: ModerationSubmissionRow;
  action: 'approve' | 'reject';
  reason?: string;
  statusChangedBy?: string;
}): Promise<{ usedApi: boolean }> {
  const { row, action, reason, statusChangedBy } = params;

  if (row.contentType !== 'written' || !isBlogWpApiConfigured()) {
    return { usedApi: false };
  }

  if (action === 'approve') {
    await approveWrittenStory({
      blogId: row.sourceId,
      statusChangedBy,
    });
  } else {
    await rejectWrittenStory({
      blogId: row.sourceId,
      reason: reason?.trim() || 'Rejected',
      statusChangedBy,
    });
  }

  return { usedApi: true };
}
