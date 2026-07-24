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
  const { contentType, id } = await params;

  if (!ALLOWED_TYPES.has(contentType) || !id) {
    notFound();
  }

  return (
    <main id="main-content">
      <ReviewSubmissionView contentType={contentType} id={id} />
    </main>
  );
}
