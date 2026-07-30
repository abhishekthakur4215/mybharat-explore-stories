import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { ReviewSubmissionView } from '@/components/moderation/ReviewSubmissionView';

type ReviewPageProps = {
  params: Promise<{
    contentType: string;
    id: string;
  }>;
};

const ALLOWED_TYPES = new Set([
  'written',
  'article',
  'podcast',
  'reel',
  'media',
]);

export const metadata: Metadata = {
  title: 'Review Submission',
  robots: {
    index: false,
    follow: false,
  },
};

export default async function ReviewSubmissionPage({ params }: ReviewPageProps) {
  const { contentType, id: rawId } = await params;
  // Guard against malformed soft-nav paths like `13?from=approved` as the id segment.
  const id = rawId.split('?')[0]?.split('#')[0]?.trim() ?? '';

  if (!ALLOWED_TYPES.has(contentType) || !id) {
    notFound();
  }

  return (
    <main id="main-content">
      <ReviewSubmissionView contentType={contentType} id={id} />
    </main>
  );
}
