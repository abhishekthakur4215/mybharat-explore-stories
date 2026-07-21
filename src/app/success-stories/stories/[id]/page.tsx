import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { DetailPageView } from '@/components/detail/DetailPageView';
import {
  getAllStoryDetailIds,
  getStoryDetailContent,
} from '@/lib/api/blogs';

type PageProps = { params: Promise<{ id: string }> };

export async function generateStaticParams() {
  const ids = await getAllStoryDetailIds();
  return ids.map((id) => ({ id }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const content = await getStoryDetailContent(id);
  if (!content) return { title: 'Story not found' };
  return {
    title: content.title,
    description: content.description,
  };
}

export default async function StoryDetailPage({ params }: PageProps) {
  const { id } = await params;
  const content = await getStoryDetailContent(id);
  if (!content) notFound();
  return <DetailPageView content={content} />;
}
