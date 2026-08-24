import type { Metadata } from 'next';
import { cookies } from 'next/headers';

import { StoryDetailClientBridge } from '@/components/detail/story/StoryDetailClientBridge';
import {
  getAllStoryDetailIds,
  getStoryDetailContent,
} from '@/lib/api/blogs';
import { buildStoryDetailMetadata } from '@/lib/metadata/detail-page-metadata';

type PageProps = { params: Promise<{ id: string }> };

/** Allow encoded slugs and blogs added after build time. */
export const dynamicParams = true;

async function readPortalToken(): Promise<string | undefined> {
  try {
    const store = await cookies();
    return store.get('token')?.value?.trim() || undefined;
  } catch {
    return undefined;
  }
}

export async function generateStaticParams() {
  const ids = await getAllStoryDetailIds();
  return ids.map((id) => ({ id }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id: rawId } = await params;
  const id = rawId.split('?')[0]?.split('#')[0]?.trim() ?? '';
  const token = await readPortalToken();
  const content = await getStoryDetailContent(id, { token });
  if (!content) return { title: 'Story not found' };
  return buildStoryDetailMetadata(id, content);
}

export default async function StoryDetailPage({ params }: PageProps) {
  const { id: rawId } = await params;
  const id = rawId.split('?')[0]?.split('#')[0]?.trim() ?? '';
  return <StoryDetailClientBridge id={id} />;
}
