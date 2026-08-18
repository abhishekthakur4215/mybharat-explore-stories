import type { Metadata } from 'next';

import { ModerationQueueView } from '@/components/moderation/ModerationQueueView';
import { MODERATION_COPY, MODERATION_STAT_CARDS } from '@/data/moderation';

export const metadata: Metadata = {
  title: 'Pending submissions',
  description: MODERATION_COPY.pending.subtitle,
  robots: {
    index: false,
    follow: false,
  },
};

export default function PendingSubmissionsPage() {
  return (
    <main id="main-content">
      <ModerationQueueView
        mode="pending"
        title={MODERATION_COPY.pending.title}
        subtitle={MODERATION_COPY.pending.subtitle}
        stats={MODERATION_STAT_CARDS}
      />
    </main>
  );
}
