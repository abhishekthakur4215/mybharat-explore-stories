'use client';

import { useEffect, useState } from 'react';
import { notFound } from 'next/navigation';

import { DetailPageView } from '@/components/detail/DetailPageView';
import { fetchPodcastDetail } from '@/lib/api/podcasts';
import type { DetailPageContent } from '@/types/detail';

type PodcastDetailClientBridgeProps = {
  id: string;
};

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
        const detail = await fetchPodcastDetail(id);
        if (cancelled) return;
        if (detail) {
          setContent(detail);
          document.title = detail.title;
        } else {
          setFailed(true);
        }
      } catch (error) {
        console.warn(
          '[podcasts] Detail fetch failed:',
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
