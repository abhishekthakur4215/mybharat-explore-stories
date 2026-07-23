import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { DetailPageView } from '@/components/detail/DetailPageView';
import { getAllDetailIds, getDetailByTypeAndId } from '@/lib/detail-content';

type PageProps = { params: Promise<{ id: string }> };

export async function generateStaticParams() {
  return getAllDetailIds('moment').map((id) => ({ id }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const content = getDetailByTypeAndId('moment', id);
  if (!content) return { title: 'Moment not found' };
  return {
    title: content.title,
    description: content.description,
  };
}

export default async function MomentDetailPage({ params }: PageProps) {
  const { id } = await params;
  const content = getDetailByTypeAndId('moment', id);
  if (!content) notFound();
  return <DetailPageView content={content} />;
}
