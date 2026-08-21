'use client';

import { useEffect } from 'react';

import {
  fetchPodcastNonces,
  incrementPodcastViews,
} from '@/lib/api/podcast-engagement';
import type { DetailPageContent } from '@/types/detail';

type DetailPodcastEngagementProps = {
  content: DetailPageContent;
};

/**
 * Podcast detail engagement side-effects (view increment).
 * Comments UI is intentionally hidden on the public detail page.
 */
export function DetailPodcastEngagement({
  content,
}: DetailPodcastEngagementProps) {
  const postId = content.engagementPostId;
  const canEngage = content.enablePodcastEngagement && postId;

  useEffect(() => {
    if (!canEngage) return;

    let cancelled = false;

    void (async () => {
      try {
        const nonces = await fetchPodcastNonces(content.id, postId);
        if (cancelled || !nonces.viewNonce) return;
        void incrementPodcastViews({
          postSlug: content.id,
          nonce: nonces.viewNonce,
        });
      } catch (loadError) {
        console.warn('[podcasts] View tracking failed:', loadError);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [canEngage, content.id, postId]);

  return null;
}
