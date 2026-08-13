'use client';

import { useEffect, useState } from 'react';
import { notFound } from 'next/navigation';

import { DetailPageView } from '@/components/detail/DetailPageView';
import { fetchStoryDetailFromElkInBrowser } from '@/lib/api/blogs-browser';
import type { DetailPageContent } from '@/types/detail';

type StoryDetailClientBridgeProps = {
  id: string;
};

export function StoryDetailClientBridge({ id }: StoryDetailClientBridgeProps) {
  const [content, setContent] = useState<DetailPageContent | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setContent(null);
    setFailed(false);

    void (async () => {
      try {
        const detail = await fetchStoryDetailFromElkInBrowser(id);
        if (cancelled) return;

        if (detail) setContent(detail);
        else setFailed(true);
      } catch (error) {
        console.warn(
          '[stories] Browser detail fetch failed:',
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
        Loading story...
      </div>
    );
  }

  return <DetailPageView content={content} />;
}
