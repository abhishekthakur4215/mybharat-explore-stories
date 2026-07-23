import type { Metadata } from 'next';

import { UploadPodcastForm } from '@/components/admin/create/UploadPodcastForm';

export const metadata: Metadata = {
  title: 'Upload Podcast',
  robots: { index: false, follow: false },
};

export default function UploadPodcastPage() {
  return (
    <main id="main-content">
      <UploadPodcastForm />
    </main>
  );
}
