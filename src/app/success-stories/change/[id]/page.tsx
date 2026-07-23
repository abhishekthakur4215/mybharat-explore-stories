import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { DetailPageView } from '@/components/detail/DetailPageView';
import { getAllDetailIds, getDetailByTypeAndId } from '@/lib/detail-content';

type PageProps = { params: Promise<{ id: string }> };

export async function generateStaticParams() {
  return getAllDetailIds('change').map((id) => ({ id }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const content = getDetailByTypeAndId('change', id);
  if (!content) return { title: 'Story not found' };
  return {
    title: content.title,
    description: content.description,
  };
}

export default async function ChangeDetailPage({ params }: PageProps) {
  const { id } = await params;
  const content = getDetailByTypeAndId('change', id);
  if (!content) notFound();
  return <DetailPageView content={content} />;
}
