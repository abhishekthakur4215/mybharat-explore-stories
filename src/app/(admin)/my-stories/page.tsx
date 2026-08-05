import type { Metadata } from 'next';

import { SuccessStoriesManagement } from '@/components/admin/management/SuccessStoriesManagement';

export const metadata: Metadata = {
  title: 'My Stories',
  description:
    'Manage stories, podcasts, and reels displayed on MY Bharat platform.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function MyStoriesPage() {
  return (
    <main id="main-content">
      <SuccessStoriesManagement />
    </main>
  );
}
