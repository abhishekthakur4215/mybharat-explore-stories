import type { Metadata } from 'next';

import { DetailPageView } from '@/components/detail/DetailPageView';
import { PodcastDetailClientBridge } from '@/components/detail/podcast/PodcastDetailClientBridge';
import {
  getAllPodcastDetailIds,
  getPodcastDetailContent,
} from '@/lib/api/podcasts';

type PageProps = { params: Promise<{ id: string }> };

/** Allow live WP slugs that were not known at build time. */
export const dynamicParams = true;

export async function generateStaticParams() {
  const ids = await getAllPodcastDetailIds();
  return ids.map((id) => ({ id }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const content = await getPodcastDetailContent(id);
  if (!content) {
    return {
      title: 'Podcast episode',
      description: 'MY Bharat podcast episode',
    };
  }
  return {
    title: content.title,
    description: content.description,
  };
}

export default async function PodcastDetailPage({ params }: PageProps) {
  const { id } = await params;
  const content = await getPodcastDetailContent(id);

  // SSR hit (localhost / egress OK)
  if (content) {
    return <DetailPageView content={content} />;
  }

  // Beta Docker often cannot reach WordPress — load detail in the browser.
  // Do not call notFound() here or live listing cards 404.
  return <PodcastDetailClientBridge id={id} />;
}
