import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { GalleryDetailView } from '@/components/detail/gallery/GalleryDetailView';
import { StoredGalleryDetailBridge } from '@/components/detail/gallery/StoredGalleryDetailBridge';
import {
  getAllGalleryDetailIds,
  getGalleryDetailById,
} from '@/lib/gallery-detail';

type PageProps = { params: Promise<{ id: string }> };

export function generateStaticParams() {
  return getAllGalleryDetailIds().map((id) => ({ id }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const decodedId = decodeURIComponent(id);
  const content = getGalleryDetailById(decodedId);
  if (!content) {
    return {
      title: decodedId.startsWith('media-') ? 'Media Gallery' : 'Photo not found',
    };
  }
  return {
    title: content.title,
    description: content.description,
  };
}

export default async function GalleryDetailPage({ params }: PageProps) {
  const { id } = await params;
  const decodedId = decodeURIComponent(id);
  const content = getGalleryDetailById(decodedId);
  if (content) return <GalleryDetailView content={content} />;
  if (decodedId.startsWith('media-')) {
    return <StoredGalleryDetailBridge id={decodedId} />;
  }
  notFound();
}
