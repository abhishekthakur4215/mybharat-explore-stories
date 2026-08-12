import type { Metadata } from 'next';

import { StoryDetailClientBridge } from '@/components/detail/story/StoryDetailClientBridge';

type PageProps = { params: Promise<{ id: string }> };

/** Allow encoded slugs and blogs added after build time. */
export const dynamicParams = true;

export function generateMetadata(): Metadata {
  return {
    title: 'Written Story',
    description: 'MY Bharat written story',
  };
}

export default async function StoryDetailPage({ params }: PageProps) {
  const { id } = await params;
  return <StoryDetailClientBridge id={id} />;
}
