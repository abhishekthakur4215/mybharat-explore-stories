'use client';

import { useEffect, useState } from 'react';
import { notFound } from 'next/navigation';

import { DetailPageView } from '@/components/detail/DetailPageView';
import { getArticleDetailContent } from '@/lib/api/articles';
import type { DetailPageContent } from '@/types/detail';

type ArticleDetailClientBridgeProps = {
  id: string;
};

export function ArticleDetailClientBridge({ id }: ArticleDetailClientBridgeProps) {
  const [content, setContent] = useState<DetailPageContent | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setContent(null);
    setFailed(false);

    void (async () => {
      try {
        const detail = await getArticleDetailContent(id);
        if (cancelled) return;

        if (detail) setContent(detail);
        else setFailed(true);
      } catch (error) {
        console.warn(
          '[articles] Browser detail fetch failed:',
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
        Loading article...
      </div>
    );
  }

  return <DetailPageView content={content} />;
}
