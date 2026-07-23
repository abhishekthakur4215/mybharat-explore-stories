import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { DetailPageView } from '@/components/detail/DetailPageView';
import {
  getAllPodcastDetailIds,
  getPodcastDetailContent,
} from '@/lib/api/podcasts';

type PageProps = { params: Promise<{ id: string }> };

export async function generateStaticParams() {
  const ids = await getAllPodcastDetailIds();
  return ids.map((id) => ({ id }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const content = await getPodcastDetailContent(id);
  if (!content) return { title: 'Episode not found' };
  return {
    title: content.title,
    description: content.description,
  };
}

export default async function PodcastDetailPage({ params }: PageProps) {
  const { id } = await params;
  const content = await getPodcastDetailContent(id);
  if (!content) notFound();
  return <DetailPageView content={content} />;
}
