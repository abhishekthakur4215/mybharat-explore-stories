'use client';

import { useEffect, useState } from 'react';
import { notFound } from 'next/navigation';

import { GalleryDetailView } from '@/components/detail/gallery/GalleryDetailView';
import {
  getStoredMediaItem,
  mapStoredMediaToGalleryDetail,
} from '@/lib/admin/media-local-store';
import type { GalleryDetailContent } from '@/lib/gallery-detail';

type StoredGalleryDetailBridgeProps = {
  id: string;
};

export function StoredGalleryDetailBridge({
  id,
}: StoredGalleryDetailBridgeProps) {
  const [content, setContent] = useState<GalleryDetailContent | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      const item = getStoredMediaItem(id);
      setContent(item ? mapStoredMediaToGalleryDetail(item) : null);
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

  return <GalleryDetailView content={content} />;
}
