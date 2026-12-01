'use client';

import { Suspense, useEffect, useState } from 'react';
import { notFound, useSearchParams } from 'next/navigation';

import { DetailPageView } from '@/components/detail/DetailPageView';
import { fetchReel, isReelsApiConfigured } from '@/lib/api/reels';
import { readAuthToken } from '@/lib/auth-token';
import { redirectToPlatformRegister } from '@/lib/auth/route-guard';
import { SITE_NAME } from '@/lib/constants';
import { getDetailByTypeAndId } from '@/lib/detail-content';
import { mapReelItemToMomentDetailContent } from '@/lib/mappers/reel-to-moderation';
import type { DetailPageContent } from '@/types/detail';

type MomentDetailClientBridgeProps = {
  id: string;
};

function MomentDetailClientBridgeInner({
  id,
}: MomentDetailClientBridgeProps) {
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
        const staticContent = getDetailByTypeAndId('moment', id);
        if (staticContent && !fromManagement) {
          if (!cancelled) setContent(staticContent);
          return;
        }

        if (!isReelsApiConfigured()) {
          if (staticContent) {
            if (!cancelled) setContent(staticContent);
            return;
          }
          if (!cancelled) setFailed(true);
          return;
        }

        // Reel API needs a login: send guests to portal login, then back here.
        if (!readAuthToken()) {
          redirectToPlatformRegister();
          return;
        }

        const reel = await fetchReel(id);
        if (cancelled) return;
        const mapped = reel ? mapReelItemToMomentDetailContent(reel) : null;
        if (mapped) {
          setContent(mapped);
          return;
        }
        if (staticContent) {
          setContent(staticContent);
          return;
        }
        setFailed(true);
      } catch (error) {
        console.warn(
          '[moments] Detail fetch failed:',
          error instanceof Error ? error.message : error,
        );
        if (cancelled) return;
        // Expired or rejected token: log in again and come back.
        if ((error as { status?: number } | null)?.status === 401) {
          redirectToPlatformRegister();
          return;
        }
        const staticContent = getDetailByTypeAndId('moment', id);
        if (staticContent) setContent(staticContent);
        else setFailed(true);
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
        Loading reel…
      </div>
    );
  }

  return <DetailPageView content={content} />;
}

export function MomentDetailClientBridge({
  id,
}: MomentDetailClientBridgeProps) {
  return (
    <Suspense
      fallback={
        <div
          role="status"
          aria-live="polite"
          style={{ padding: '4rem 1.5rem', textAlign: 'center' }}
        >
          Loading reel…
        </div>
      }
    >
      <MomentDetailClientBridgeInner id={id} />
    </Suspense>
  );
}
