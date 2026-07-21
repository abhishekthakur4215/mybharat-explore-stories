import type { Metadata } from 'next';

import { UploadMediaForm } from '@/components/admin/create/UploadMediaForm';

export const metadata: Metadata = {
  title: 'Upload Media',
  robots: { index: false, follow: false },
};

export default function UploadMediaPage() {
  return (
    <main id="main-content">
      <UploadMediaForm />
    </main>
  );
}
