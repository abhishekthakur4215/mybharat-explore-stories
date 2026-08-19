import type { Metadata } from 'next';

import { PodcastDetailClientBridge } from '@/components/detail/podcast/PodcastDetailClientBridge';

type PageProps = { params: Promise<{ id: string }> };

export const dynamic = 'force-dynamic';
export const dynamicParams = true;

export const metadata: Metadata = {
  title: 'Podcast episode',
  description: 'MY Bharat podcast episode',
};

export default async function PodcastDetailPage({ params }: PageProps) {
  const { id } = await params;
  return <PodcastDetailClientBridge id={id} />;
}
