'use client';

import { useEffect, useState } from 'react';
import { notFound } from 'next/navigation';

import { DetailPageView } from '@/components/detail/DetailPageView';
import { fetchPodcastDetailInBrowser } from '@/lib/api/podcasts-browser';
import type { DetailPageContent } from '@/types/detail';

type PodcastDetailClientBridgeProps = {
  id: string;
};

/**
 * When Docker SSR cannot reach WordPress, `getPodcastDetailContent` is null and
 * used to call `notFound()` (404). This bridge loads the same public SEO + AJAX
 * APIs from the browser (CORS *) so live listing cards open correctly on beta.
 */
export function PodcastDetailClientBridge({
  id,
}: PodcastDetailClientBridgeProps) {
  const [content, setContent] = useState<DetailPageContent | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setContent(null);
    setFailed(false);

    void (async () => {
      try {
        const detail = await fetchPodcastDetailInBrowser(id);
        if (cancelled) return;
        if (detail) setContent(detail);
        else setFailed(true);
      } catch (error) {
        console.warn(
          '[podcasts] Browser detail fetch failed:',
          error instanceof Error ? error.message : error,
        );
        if (!cancelled) setFailed(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [id]);

  if (failed) notFound();

  if (!content) {
    return (
      <div
        role="status"
        aria-live="polite"
        style={{ padding: '4rem 1.5rem', textAlign: 'center' }}
      >
        Loading episode…
      </div>
    );
  }

  return <DetailPageView content={content} />;
}
