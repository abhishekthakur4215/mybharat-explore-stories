'use client';

import { useEffect, useState } from 'react';
import { notFound } from 'next/navigation';

import { DetailPageView } from '@/components/detail/DetailPageView';
import { withAppBasePath } from '@/constants/constants';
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
        const response = await fetch(
          withAppBasePath(`/api/stories/${encodeURIComponent(id)}`),
          {
            credentials: 'same-origin',
            headers: { Accept: 'application/json' },
            cache: 'no-store',
          },
        );

        if (cancelled) return;

        if (!response.ok) {
          setFailed(true);
          return;
        }

        const detail = (await response.json()) as DetailPageContent;
        if (!cancelled) setContent(detail);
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
