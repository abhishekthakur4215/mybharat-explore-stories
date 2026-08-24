'use client';

import { Suspense, useEffect, useState } from 'react';
import { notFound, useSearchParams } from 'next/navigation';

import { DetailPageView } from '@/components/detail/DetailPageView';
import {
  fetchArticleDetailFromElkInBrowser,
  fetchArticleDetailFromManagementInBrowser,
} from '@/lib/api/articles';
import { SITE_NAME } from '@/lib/constants';
import type { DetailPageContent } from '@/types/detail';

type ArticleDetailClientBridgeProps = {
  id: string;
};

function ArticleDetailClientBridgeInner({ id }: ArticleDetailClientBridgeProps) {
  const searchParams = useSearchParams();
  const fromManagement = searchParams.get('from') === 'management';
  const [content, setContent] = useState<DetailPageContent | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setContent(null);
    setFailed(false);

    void (async () => {
      try {
        const detail = fromManagement
          ? await fetchArticleDetailFromManagementInBrowser(id)
          : await fetchArticleDetailFromElkInBrowser(id);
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
  }, [fromManagement, id]);

  useEffect(() => {
    if (!content?.title?.trim()) return;
    const nextTitle = `${content.title.trim()} | ${SITE_NAME}`;
    document.title = nextTitle;
  }, [content?.title]);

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

export function ArticleDetailClientBridge({ id }: ArticleDetailClientBridgeProps) {
  return (
    <Suspense
      fallback={
        <div
          role="status"
          aria-live="polite"
          style={{ padding: '4rem 1.5rem', textAlign: 'center' }}
        >
          Loading article...
        </div>
      }
    >
      <ArticleDetailClientBridgeInner id={id} />
    </Suspense>
  );
}
