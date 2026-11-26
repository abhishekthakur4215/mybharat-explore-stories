import type { Metadata } from 'next';

import { MomentDetailClientBridge } from '@/components/detail/moment/MomentDetailClientBridge';
import { getDetailByTypeAndId } from '@/lib/detail-content';

type PageProps = { params: Promise<{ id: string }> };

export const dynamic = 'force-dynamic';
export const dynamicParams = true;

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { id: rawId } = await params;
  const id = rawId.split('?')[0]?.split('#')[0]?.trim() ?? '';
  const content = getDetailByTypeAndId('moment', id);
  if (!content) return { title: 'Reel' };
  return {
    title: content.title,
    description: content.description,
  };
}

export default async function MomentDetailPage({ params }: PageProps) {
  const { id: rawId } = await params;
  const id = rawId.split('?')[0]?.split('#')[0]?.trim() ?? '';
  return <MomentDetailClientBridge id={id} />;
}
