import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { StoredVideoDetailBridge } from '@/components/detail/video/StoredVideoDetailBridge';
import { VideoDetailView } from '@/components/detail/video/VideoDetailView';
import {
  getAllVideoDetailIds,
  getVideoDetailById,
} from '@/lib/video-detail';

type PageProps = { params: Promise<{ id: string }> };

export function generateStaticParams() {
  return getAllVideoDetailIds().map((id) => ({ id }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const decodedId = decodeURIComponent(id);
  const content = getVideoDetailById(decodedId);
  if (!content) {
    return {
      title: decodedId.startsWith('media-') ? 'Video Media' : 'Video not found',
    };
  }
  return {
    title: content.title,
    description: content.description,
  };
}

export default async function VideoDetailPage({ params }: PageProps) {
  const { id } = await params;
  const decodedId = decodeURIComponent(id);
  const content = getVideoDetailById(decodedId);
  if (content) return <VideoDetailView content={content} />;
  if (decodedId.startsWith('media-')) {
    return <StoredVideoDetailBridge id={decodedId} />;
  }
  notFound();
}
