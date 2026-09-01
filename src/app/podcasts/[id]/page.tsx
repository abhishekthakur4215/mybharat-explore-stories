import type { Metadata } from 'next';

import { PodcastDetailClientBridge } from '@/components/detail/podcast/PodcastDetailClientBridge';
import { getPodcastDetailContent } from '@/lib/api/podcast-detail-content';
import { buildPodcastDetailMetadata } from '@/lib/metadata/detail-page-metadata';

type PageProps = { params: Promise<{ id: string }> };

export const dynamic = 'force-dynamic';
export const dynamicParams = true;

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { id: rawId } = await params;
  const id = rawId.split('?')[0]?.split('#')[0]?.trim() ?? '';
  const content = await getPodcastDetailContent(id);
  if (!content) return { title: 'Podcast episode' };
  return buildPodcastDetailMetadata(id, content);
}

export default async function PodcastDetailPage({ params }: PageProps) {
  const { id: rawId } = await params;
  const id = rawId.split('?')[0]?.split('#')[0]?.trim() ?? '';
  return <PodcastDetailClientBridge id={id} />;
}
