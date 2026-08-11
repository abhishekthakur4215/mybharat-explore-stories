import type { Metadata } from 'next';
import { cookies } from 'next/headers';

import { FeaturedContentView } from '@/components/moderation/FeaturedContentView';
import { MODERATION_COPY } from '@/data/moderation';
import { getModerationFeaturedItems } from '@/lib/api/moderation';

export const metadata: Metadata = {
  title: 'Homepage featured content',
  description: MODERATION_COPY.featured.subtitle,
  robots: {
    index: false,
    follow: false,
  },
};

export default async function FeaturedContentPage() {
  const store = await cookies();
  const token = store.get('token')?.value?.trim() || undefined;

  const items = await getModerationFeaturedItems({ token });

  return (
    <main id="main-content">
      <FeaturedContentView
        title={MODERATION_COPY.featured.title}
        subtitle={MODERATION_COPY.featured.subtitle}
        items={items}
      />
    </main>
  );
}
