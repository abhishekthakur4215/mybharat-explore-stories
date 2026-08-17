import type { Metadata } from 'next';

import { FeaturedContentView } from '@/components/moderation/FeaturedContentView';
import { MODERATION_COPY } from '@/data/moderation';

export const metadata: Metadata = {
  title: 'Homepage featured content',
  description: MODERATION_COPY.featured.subtitle,
  robots: {
    index: false,
    follow: false,
  },
};

export default function FeaturedContentPage() {
  return (
    <main id="main-content">
      <FeaturedContentView
        title={MODERATION_COPY.featured.title}
        subtitle={MODERATION_COPY.featured.subtitle}
      />
    </main>
  );
}
