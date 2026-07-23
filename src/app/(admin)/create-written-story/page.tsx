import type { Metadata } from 'next';

import { CreateWrittenStoryForm } from '@/components/admin/create/CreateWrittenStoryForm';

export const metadata: Metadata = {
  title: 'Create Written Story',
  robots: { index: false, follow: false },
};

export default function CreateWrittenStoryPage() {
  return (
    <main id="main-content">
      <CreateWrittenStoryForm />
    </main>
  );
}
