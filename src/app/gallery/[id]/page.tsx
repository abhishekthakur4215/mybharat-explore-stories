import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { GalleryDetailView } from '@/components/detail/gallery/GalleryDetailView';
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
  const content = getGalleryDetailById(decodeURIComponent(id));
  if (!content) return { title: 'Photo not found' };
  return {
    title: content.title,
    description: content.description,
  };
}

export default async function GalleryDetailPage({ params }: PageProps) {
  const { id } = await params;
  const content = getGalleryDetailById(decodeURIComponent(id));
  if (!content) notFound();
  return <GalleryDetailView content={content} />;
}
