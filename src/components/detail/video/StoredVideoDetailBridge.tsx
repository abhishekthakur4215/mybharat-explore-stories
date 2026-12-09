'use client';

import { useEffect, useState } from 'react';
import { notFound } from 'next/navigation';

import { VideoDetailView } from '@/components/detail/video/VideoDetailView';
import {
  getStoredMediaItem,
  mapStoredMediaToVideoDetail,
} from '@/lib/admin/media-local-store';
import type { VideoDetailContent } from '@/lib/video-detail';

type StoredVideoDetailBridgeProps = {
  id: string;
};

export function StoredVideoDetailBridge({
  id,
}: StoredVideoDetailBridgeProps) {
  const [content, setContent] = useState<VideoDetailContent | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      const item = getStoredMediaItem(id);
      setContent(item ? mapStoredMediaToVideoDetail(item) : null);
      setChecked(true);
    });
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    if (content?.title) {
      document.title = content.title;
    }
  }, [content?.title]);

  if (checked && !content) {
    notFound();
  }

  if (!content) {
    return null;
  }

  return <VideoDetailView content={content} />;
}
