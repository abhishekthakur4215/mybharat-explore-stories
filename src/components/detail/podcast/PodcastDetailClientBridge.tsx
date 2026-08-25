'use client';

import { Suspense, useEffect, useState } from 'react';
import { notFound, useSearchParams } from 'next/navigation';

import { DetailPageView } from '@/components/detail/DetailPageView';
import {
  fetchPodcastDetail,
  fetchPodcastDetailFromManagementInBrowser,
} from '@/lib/api/podcasts';
import { SITE_NAME } from '@/lib/constants';
import type { DetailPageContent } from '@/types/detail';

type PodcastDetailClientBridgeProps = {
  id: string;
};

function PodcastDetailClientBridgeInner({
  id,
}: PodcastDetailClientBridgeProps) {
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
          ? await fetchPodcastDetailFromManagementInBrowser(id)
          : await fetchPodcastDetail(id);
        if (cancelled) return;

        if (detail) setContent(detail);
        else setFailed(true);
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
  }, [fromManagement, id]);

  useEffect(() => {
    if (!content?.title?.trim()) return;
    document.title = `${content.title.trim()} | ${SITE_NAME}`;
  }, [content?.title]);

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

export function PodcastDetailClientBridge({
  id,
}: PodcastDetailClientBridgeProps) {
  return (
    <Suspense
      fallback={
        <div
          role="status"
          aria-live="polite"
          style={{ padding: '4rem 1.5rem', textAlign: 'center' }}
        >
          Loading episode…
        </div>
      }
    >
      <PodcastDetailClientBridgeInner id={id} />
    </Suspense>
  );
}
