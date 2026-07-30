import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';

import { DetailPageView } from '@/components/detail/DetailPageView';
import { getArticleDetailContent } from '@/lib/api/articles';

type PageProps = { params: Promise<{ id: string }> };

async function readPortalToken(): Promise<string | undefined> {
  try {
    const store = await cookies();
    return store.get('token')?.value?.trim() || undefined;
  } catch {
    return undefined;
  }
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id: rawId } = await params;
  const id = rawId.split('?')[0]?.split('#')[0]?.trim() ?? '';
  const token = await readPortalToken();
  const content = await getArticleDetailContent(id, { token });
  if (!content) return { title: 'Article not found' };
  return {
    title: content.title,
    description: content.description,
  };
}

export default async function ArticleDetailPage({ params }: PageProps) {
  const { id: rawId } = await params;
  const id = rawId.split('?')[0]?.split('#')[0]?.trim() ?? '';
  const token = await readPortalToken();
  const content = await getArticleDetailContent(id, { token });
  if (!content) notFound();
  return <DetailPageView content={content} />;
}
