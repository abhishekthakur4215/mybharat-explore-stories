import type { Metadata } from 'next';
import { Suspense } from 'react';

import { CreateWrittenStoryForm } from '@/components/admin/create/written-story-form/CreateWrittenStoryForm';

export const metadata: Metadata = {
  title: 'Create Written Story',
  robots: { index: false, follow: false },
};

export default function CreateWrittenStoryPage() {
  return (
    <main id="main-content">
      <Suspense
        fallback={
          <p className="ux4g-text ux4g-fs-16 ux4g-lh-24">Loading form…</p>
        }
      >
        <CreateWrittenStoryForm />
      </Suspense>
    </main>
  );
}
