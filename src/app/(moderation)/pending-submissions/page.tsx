import type { Metadata } from 'next';

import { ModerationQueueView } from '@/components/moderation/ModerationQueueView';
import { MODERATION_COPY, MODERATION_STAT_CARDS } from '@/data/moderation';
import { getModerationPodcastRows } from '@/lib/api/moderation';

export const metadata: Metadata = {
  title: 'Pending submissions',
  description: MODERATION_COPY.pending.subtitle,
  robots: {
    index: false,
    follow: false,
  },
};

export default async function PendingSubmissionsPage() {
  const podcastRows = await getModerationPodcastRows('pending');

  return (
    <main id="main-content">
      <ModerationQueueView
        mode="pending"
        title={MODERATION_COPY.pending.title}
        subtitle={MODERATION_COPY.pending.subtitle}
        stats={MODERATION_STAT_CARDS}
        podcastRows={podcastRows}
      />
    </main>
  );
}
