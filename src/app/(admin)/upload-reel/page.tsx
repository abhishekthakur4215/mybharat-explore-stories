import type { Metadata } from 'next';

import { UploadReelForm } from '@/components/admin/create/UploadReelForm';

export const metadata: Metadata = {
  title: 'Upload Reel',
  robots: { index: false, follow: false },
};

export default function UploadReelPage() {
  return (
    <main id="main-content">
      <UploadReelForm />
    </main>
  );
}
