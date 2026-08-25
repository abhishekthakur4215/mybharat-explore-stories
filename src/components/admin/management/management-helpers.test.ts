import {
  canEditStoryRow,
  normalizeMyStoriesActionMessage,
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
  it('allows editing draft/pending/rejected podcasts', () => {
    expect(
      canEditStoryRow(baseRow({ type: 'Podcast', status: 'Draft' })),
    ).toBe(true);
    expect(
      canEditStoryRow(baseRow({ type: 'Podcast', status: 'Pending' })),
    ).toBe(true);
    expect(
      canEditStoryRow(baseRow({ type: 'Podcast', status: 'Rejected' })),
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

describe('normalizeMyStoriesActionMessage', () => {
  it('keeps app-authored return messages unchanged', () => {
    expect(
      normalizeMyStoriesActionMessage(
        'Blog saved as draft successfully.',
        'written',
      ),
    ).toBe('Blog saved as draft successfully.');
  });

  it('maps API queued messages to submitted copy', () => {
    expect(
      normalizeMyStoriesActionMessage('Blog queued for approval', 'written'),
    ).toBe('Blog submitted for review successfully.');
    expect(
      normalizeMyStoriesActionMessage('Blog queued successfully', 'written'),
    ).toBe('Blog submitted for review successfully.');
  });

  it('preserves duplicate success copy', () => {
    expect(
      normalizeMyStoriesActionMessage(
        'Draft copy created for “Copy of Demo”.',
        'written',
      ),
    ).toBe('Draft copy created for “Copy of Demo”.');
  });
});
