import type { Metadata } from 'next';

import { ModerationQueueView } from '@/components/moderation/ModerationQueueView';
import { MODERATION_COPY, MODERATION_STAT_CARDS } from '@/data/moderation';
import { getModerationPodcastRows } from '@/lib/api/moderation';

export const metadata: Metadata = {
  title: 'Approved submissions',
  description: MODERATION_COPY.approved.subtitle,
  robots: {
    index: false,
    follow: false,
  },
};

export default async function ApprovedSubmissionsPage() {
  const podcastRows = await getModerationPodcastRows('approved');

  return (
    <main id="main-content">
      <ModerationQueueView
        mode="approved"
        title={MODERATION_COPY.approved.title}
        subtitle={MODERATION_COPY.approved.subtitle}
        stats={MODERATION_STAT_CARDS}
        podcastRows={podcastRows}
      />
    </main>
  );
}
