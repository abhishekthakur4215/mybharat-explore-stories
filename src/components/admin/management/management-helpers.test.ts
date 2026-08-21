import type { AdminStoryRow } from '@/data/admin-stories';
import {
  canEditStoryRow,
  storyEditHref,
} from '@/components/admin/management/management-helpers';
import { ADMIN_CREATE_ROUTES } from '@/data/admin-create';

function baseRow(overrides: Partial<AdminStoryRow>): AdminStoryRow {
  return {
    id: 'row-1',
    title: 'Sample',
    type: 'Blog',
    category: 'Volunteering',
    createdBy: 'Author',
    dateCreated: '1 Jan',
    status: 'Draft',
    views: '—',
    likes: '—',
    ...overrides,
  };
}

describe('management-helpers podcast edit', () => {
  it('allows editing draft/pending podcasts', () => {
    expect(
      canEditStoryRow(baseRow({ type: 'Podcast', status: 'Draft' })),
    ).toBe(true);
    expect(
      canEditStoryRow(baseRow({ type: 'Podcast', status: 'Pending' })),
    ).toBe(true);
    expect(
      canEditStoryRow(baseRow({ type: 'Podcast', status: 'Published' })),
    ).toBe(false);
  });

  it('builds podcast edit href from podcastId', () => {
    expect(
      storyEditHref(
        baseRow({
          type: 'Podcast',
          status: 'Pending',
          podcastId: 'enc-77',
          id: 'slug-77',
        }),
      ),
    ).toBe(`${ADMIN_CREATE_ROUTES.podcast}?id=enc-77&type=podcast`);
  });
});
